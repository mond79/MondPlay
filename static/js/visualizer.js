/**
 * Mond Play — Apple Music 스타일 시네마틱 풀스크린 감상 모드
 * 대형 앨범 커버 + 실시간 LRC 싱크 가사 + 대기열 + Web Audio API 오디오 스펙트럼 통합
 */

const Visualizer = {
    canvas: null,
    ctx: null,
    animationId: null,
    isActive: false,
    mode: 'lyrics',          // 'lyrics' | 'visualizer' | 'queue'
    isSeeking: false,
    lrcLines: [],
    isLrcMode: false,
    currentLrcIndex: -1,
    renderedSongId: null,
    prevBarHeights: [],
    _freqData: null,
    _cachedAccentColor: '#fc3c44',
    _cachedFullGrad: null,
    _cachedAmbientGrad: null,
    _canvasW: 0,
    _canvasH: 0,

    init() {
        this._bindUI();
        this._bindAudioEvents();
    },

    _bindUI() {
        const btn = document.getElementById('btn-visualizer');
        const overlay = document.getElementById('visualizer-overlay');
        const closeBtn = document.getElementById('btn-visualizer-close');
        const fsBtn = document.getElementById('btn-cinema-fullscreen');
        if (!btn || !overlay) return;

        btn.addEventListener('click', () => this.toggle());

        if (closeBtn) {
            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.close();
            });
        }

        if (fsBtn) {
            fsBtn.addEventListener('click', () => this._toggleBrowserFullscreen());
        }

        // 모드 탭 전환 (가사 / 비주얼라이저 / 대기열)
        overlay.querySelectorAll('.cinema-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                this.setMode(tab.dataset.mode);
            });
        });

        // 트랜스포트 컨트롤
        const playBtn = document.getElementById('cinema-btn-play');
        const prevBtn = document.getElementById('cinema-btn-prev');
        const nextBtn = document.getElementById('cinema-btn-next');
        const shuffleBtn = document.getElementById('cinema-btn-shuffle');
        const repeatBtn = document.getElementById('cinema-btn-repeat');
        const likeBtn = document.getElementById('cinema-like-btn');
        const muteBtn = document.getElementById('cinema-btn-mute');

        if (playBtn) playBtn.addEventListener('click', () => Player.togglePlay());
        if (prevBtn) prevBtn.addEventListener('click', () => Player.prev());
        if (nextBtn) nextBtn.addEventListener('click', () => Player.next());
        if (shuffleBtn) shuffleBtn.addEventListener('click', () => {
            Player.toggleShuffle();
            this.syncControls();
            this.syncQueue();
        });
        if (repeatBtn) repeatBtn.addEventListener('click', () => {
            Player.toggleRepeat();
            this.syncControls();
        });
        if (likeBtn) likeBtn.addEventListener('click', () => {
            const song = Player.currentSong();
            if (song) Player._toggleLike(song.id);
        });
        if (muteBtn) muteBtn.addEventListener('click', () => {
            Player.toggleMute();
            this.syncVolume();
        });

        // 진행 바 (마우스 + 터치 지원)
        const progressBar = document.getElementById('cinema-progress-bar');
        if (progressBar) {
            progressBar.addEventListener('mousedown', (e) => this._onSeekStart(e));
            progressBar.addEventListener('touchstart', (e) => this._onSeekStart(e), { passive: false });
        }

        // 볼륨 바 (마우스 + 터치 지원)
        const volumeBar = document.getElementById('cinema-volume-bar');
        if (volumeBar) {
            volumeBar.addEventListener('mousedown', (e) => this._onVolumeStart(e));
            volumeBar.addEventListener('touchstart', (e) => this._onVolumeStart(e), { passive: false });
        }

        // 가사 싱크 미세조정 (Player의 곡별 오프셋과 공유)
        const syncBar = document.getElementById('cinema-sync-bar');
        if (syncBar) {
            syncBar.querySelectorAll('.cinema-sync-btn').forEach(b => {
                b.addEventListener('click', () => {
                    const song = Player.currentSong();
                    if (!song || !this.isLrcMode) return;
                    const delta = parseFloat(b.dataset.offset);
                    const currentOffset = Player._getCurrentLrcOffset();
                    const newOffset = Math.max(-10, Math.min(10, parseFloat((currentOffset + delta).toFixed(1))));
                    localStorage.setItem(`mp-lrc-offset-song-${song.id}`, newOffset);
                    this._updateSyncOffsetUI(newOffset);
                    Player._updateLrcOffsetUI(newOffset);
                    this._syncLyrics(Player.audio.currentTime + newOffset);
                    if (window.App) App.showToast(`가사 싱크: ${newOffset > 0 ? '+' : ''}${newOffset}초`);
                });
            });
            const resetBtn = document.getElementById('cinema-sync-reset');
            if (resetBtn) {
                resetBtn.addEventListener('click', () => {
                    const song = Player.currentSong();
                    if (!song || !this.isLrcMode) return;
                    localStorage.removeItem(`mp-lrc-offset-song-${song.id}`);
                    this._updateSyncOffsetUI(0);
                    Player._updateLrcOffsetUI(0);
                    this._syncLyrics(Player.audio.currentTime);
                    if (window.App) App.showToast('가사 싱크를 초기화했습니다');
                });
            }
        }

        // ESC 키로 닫기
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isActive) {
                this.close();
            }
        });

        window.addEventListener('resize', () => {
            if (this.isActive) this._resizeCanvas();
        });
    },

    _bindAudioEvents() {
        const audio = document.getElementById('audio-element');
        if (!audio) return;

        audio.addEventListener('timeupdate', () => {
            if (!this.isActive) return;
            if (!this.isSeeking) this.syncProgress();
            if (this.isLrcMode && this.mode === 'lyrics') {
                const offset = Player._getCurrentLrcOffset();
                this._syncLyrics(audio.currentTime + offset);
            }
        });

        audio.addEventListener('play', () => {
            if (this.isActive) this.syncPlayState();
        });

        audio.addEventListener('pause', () => {
            if (this.isActive) this.syncPlayState();
        });

        audio.addEventListener('loadedmetadata', () => {
            if (!this.isActive) return;
            this.syncProgress();
            this.syncMeta();
        });

        audio.addEventListener('volumechange', () => {
            if (this.isActive) this.syncVolume();
        });
    },

    toggle() {
        if (this.isActive) this.close();
        else this.open();
    },

    open() {
        if (window.Equalizer) Equalizer.resume();

        const overlay = document.getElementById('visualizer-overlay');
        if (!overlay) return;

        overlay.classList.remove('hidden');
        this.isActive = true;

        if (!this.canvas) {
            this.canvas = document.getElementById('visualizer-canvas');
            this.ctx = this.canvas.getContext('2d');
        }

        this._resizeCanvas();
        this.prevBarHeights = [];
        this.syncAll();
        this._draw();
    },

    close() {
        const overlay = document.getElementById('visualizer-overlay');
        if (overlay) overlay.classList.add('hidden');
        this.isActive = false;

        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        }
    },

    setMode(newMode) {
        if (!['lyrics', 'visualizer', 'queue'].includes(newMode)) return;
        this.mode = newMode;

        const overlay = document.getElementById('visualizer-overlay');
        overlay.classList.remove('mode-lyrics', 'mode-visualizer', 'mode-queue');
        overlay.classList.add(`mode-${newMode}`);

        overlay.querySelectorAll('.cinema-tab').forEach(tab => {
            const active = tab.dataset.mode === newMode;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', active ? 'true' : 'false');
        });

        const lyricsPanel = document.getElementById('cinema-lyrics-panel');
        const queuePanel = document.getElementById('cinema-queue-panel');
        if (lyricsPanel) lyricsPanel.classList.toggle('hidden', newMode !== 'lyrics');
        if (queuePanel) queuePanel.classList.toggle('hidden', newMode !== 'queue');

        if (newMode === 'lyrics') {
            this.syncLyricsPanel(true);
        } else if (newMode === 'queue') {
            this.syncQueue();
        }
    },

    _toggleBrowserFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    },

    _resizeCanvas() {
        if (!this.canvas) return;
        // 1x 픽셀 + 하단 50% 높이로 캔버스 부하를 줄여 60fps 유지
        const w = window.innerWidth;
        const h = Math.max(200, Math.floor(window.innerHeight * 0.5));
        this.canvas.width = w;
        this.canvas.height = h;
        this._canvasW = w;
        this._canvasH = h;
        this._rebuildGradients();
    },

    _rebuildGradients() {
        if (!this.ctx || !this._canvasW || !this._canvasH) return;
        const w = this._canvasW;
        const h = this._canvasH;
        const accent = this._cachedAccentColor || '#fc3c44';

        const fullGrad = this.ctx.createLinearGradient(0, 0, w, 0);
        fullGrad.addColorStop(0.0, '#60a5fa');
        fullGrad.addColorStop(0.35, '#a78bfa');
        fullGrad.addColorStop(0.7, '#f472b6');
        fullGrad.addColorStop(1.0, accent);
        this._cachedFullGrad = fullGrad;

        // 가사/대기열 모드용: 하단에서 또렷하고 은은하게 빛나는 수직 글로우 그라데이션
        const ambGrad = this.ctx.createLinearGradient(0, h * 0.45, 0, h);
        ambGrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        ambGrad.addColorStop(0.55, accent);
        ambGrad.addColorStop(1, 'rgba(255, 255, 255, 0.22)');
        this._cachedAmbientGrad = ambGrad;
    },

    // ─── 전체 UI 동기화 ───

    syncAll() {
        if (!this.isActive) return;
        this._updateBackground(Player.currentSong());
        this.syncPlayState();
        this.syncProgress();
        this.syncControls();
        this.syncVolume();
    },

    _refreshAccentColor(songOverride = null) {
        const song = songOverride || Player.currentSong();
        const cssColor = getComputedStyle(document.documentElement)
            .getPropertyValue('--dynamic-color').trim();
        this._cachedAccentColor = cssColor || (song && song.dominant_color) || '#fc3c44';
        this._rebuildGradients();
    },

    // Player._updateNowPlaying 호환 진입점
    _updateBackground(songOverride = null) {
        const song = songOverride || Player.currentSong();
        const bg = document.getElementById('visualizer-bg');
        if (bg) {
            if (song) {
                bg.style.backgroundImage = `url('/api/songs/${song.id}/cover')`;
            } else {
                bg.style.backgroundImage = '';
            }
        }
        this._refreshAccentColor(song);
        setTimeout(() => this._refreshAccentColor(song), 200);
        if (this.isActive) {
            this.syncMeta(song);
            if (this.mode === 'lyrics') {
                this.syncLyricsPanel(true, song);
            } else if (this.mode === 'queue') {
                this.syncQueue();
            }
            this._preloadNextCover();
        }
    },

    _preloadNextCover() {
        let nextSong = null;
        if (Player.isShuffle) {
            const nextPos = Player.shufflePos + 1;
            if (nextPos < Player.shuffleOrder.length) {
                nextSong = Player.queue[Player.shuffleOrder[nextPos]];
            }
        } else if (Player.currentIndex + 1 < Player.queue.length) {
            nextSong = Player.queue[Player.currentIndex + 1];
        }
        if (nextSong) {
            const preload = new Image();
            preload.crossOrigin = 'Anonymous';
            preload.src = `/api/songs/${nextSong.id}/cover`;
        }
    },

    syncMeta(songOverride = null) {
        const song = songOverride || Player.currentSong();
        const titleEl = document.getElementById('cinema-title');
        const artistEl = document.getElementById('cinema-artist');
        const albumEl = document.getElementById('cinema-album');
        const coverImg = document.getElementById('cinema-cover');
        const noCover = document.getElementById('cinema-no-cover');
        const likeBtn = document.getElementById('cinema-like-btn');

        if (!song) {
            if (titleEl) titleEl.textContent = '재생 중인 곡이 없습니다';
            if (artistEl) artistEl.textContent = '음악을 선택해 재생하세요';
            if (albumEl) albumEl.textContent = '';
            if (coverImg) { coverImg.classList.remove('visible'); coverImg.removeAttribute('src'); }
            if (noCover) noCover.style.display = 'flex';
            if (likeBtn) likeBtn.classList.remove('liked');
            return;
        }

        if (titleEl) titleEl.textContent = song.title || '알 수 없는 곡';
        if (artistEl) artistEl.textContent = song.artist || '알 수 없는 아티스트';
        if (albumEl) albumEl.textContent = song.album || '';

        if (coverImg && noCover) {
            const newSrc = `/api/songs/${song.id}/cover`;
            const targetSongId = song.id;
            coverImg.crossOrigin = 'Anonymous';

            if (coverImg.getAttribute('src') === newSrc && coverImg.complete && coverImg.naturalWidth > 0) {
                coverImg.classList.add('visible');
                noCover.style.display = 'none';
            } else {
                // 새 곡 전환 시 opacity만 0으로 내리고 DOM 렌더링 유지 -> 즉시 디코딩/표시
                coverImg.classList.remove('visible');
                noCover.style.display = 'flex';

                coverImg.onload = () => {
                    const activeSong = Player.currentSong();
                    if (activeSong && activeSong.id !== targetSongId) return;
                    if (coverImg.naturalWidth > 0) {
                        coverImg.classList.add('visible');
                        noCover.style.display = 'none';
                    }
                };
                coverImg.onerror = () => {
                    const activeSong = Player.currentSong();
                    if (activeSong && activeSong.id !== targetSongId) return;
                    coverImg.classList.remove('visible');
                    noCover.style.display = 'flex';
                };
                coverImg.src = newSrc;

                if (coverImg.complete && coverImg.naturalWidth > 0) {
                    coverImg.classList.add('visible');
                    noCover.style.display = 'none';
                }
            }
        }

        if (likeBtn) {
            likeBtn.classList.toggle('liked', !!song.liked);
        }
    },

    syncPlayState() {
        const isPlaying = Player.isPlaying;
        const iconPlay = document.getElementById('cinema-icon-play');
        const iconPause = document.getElementById('cinema-icon-pause');
        const coverWrap = document.getElementById('cinema-cover-wrap');

        if (iconPlay) iconPlay.classList.toggle('hidden', isPlaying);
        if (iconPause) iconPause.classList.toggle('hidden', !isPlaying);
        if (coverWrap) coverWrap.classList.toggle('paused', !isPlaying);
    },

    syncProgress() {
        const audio = Player.audio;
        if (!audio) return;
        const current = audio.currentTime || 0;
        const total = audio.duration || 0;
        const pct = total > 0 ? (current / total) * 100 : 0;

        const fill = document.getElementById('cinema-progress-fill');
        const thumb = document.getElementById('cinema-progress-thumb');
        const curEl = document.getElementById('cinema-current-time');
        const totEl = document.getElementById('cinema-total-time');

        if (fill) fill.style.width = `${pct}%`;
        if (thumb) thumb.style.left = `${pct}%`;
        if (curEl) curEl.textContent = Player._formatTime(current);
        if (totEl) totEl.textContent = Player._formatTime(total);
    },

    syncControls() {
        const shuffleBtn = document.getElementById('cinema-btn-shuffle');
        const repeatBtn = document.getElementById('cinema-btn-repeat');
        const likeBtn = document.getElementById('cinema-like-btn');
        const song = Player.currentSong();

        if (shuffleBtn) shuffleBtn.classList.toggle('active', !!Player.isShuffle);
        if (repeatBtn) {
            repeatBtn.classList.toggle('active', Player.repeatMode !== 'none');
            repeatBtn.setAttribute('data-mode', Player.repeatMode);
        }
        if (likeBtn) likeBtn.classList.toggle('liked', !!(song && song.liked));
    },

    syncVolume() {
        const fill = document.getElementById('cinema-volume-fill');
        const volOn = document.getElementById('cinema-vol-on');
        const volOff = document.getElementById('cinema-vol-off');
        const muted = Player.isMuted || Player.volume === 0;

        if (fill) fill.style.width = `${muted ? 0 : Player.volume * 100}%`;
        if (volOn) volOn.classList.toggle('hidden', muted);
        if (volOff) volOff.classList.toggle('hidden', !muted);
    },

    // ─── 시네마 실시간 가사 엔진 ───

    _parseLRC(text) {
        if (!text) return { isLrc: false, lines: [] };
        const lines = [];
        const lrcPattern = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)/;
        let hasTimestamp = false;

        text.split('\n').forEach(raw => {
            const line = raw.trim();
            if (!line) return;
            const match = line.match(lrcPattern);
            if (match) {
                hasTimestamp = true;
                const mins = parseInt(match[1]);
                const secs = parseInt(match[2]);
                const ms = match[3] ? parseInt(match[3].padEnd(3, '0')) : 0;
                const time = mins * 60 + secs + ms / 1000;
                const content = match[4].trim();
                if (!line.match(/^\[(ti|ar|al|by|offset|re|ve):/i)) {
                    lines.push({ time, text: content });
                }
            } else if (!hasTimestamp) {
                lines.push({ time: -1, text: line });
            }
        });

        if (hasTimestamp) lines.sort((a, b) => a.time - b.time);
        return { isLrc: hasTimestamp, lines };
    },

    syncLyricsPanel(force = false, songOverride = null) {
        const song = songOverride || Player.currentSong();
        const container = document.getElementById('cinema-lyrics-content');
        const syncBar = document.getElementById('cinema-sync-bar');
        if (!container) return;

        const songId = song ? song.id : null;
        if (!force && songId === this.renderedSongId) return;
        this.renderedSongId = songId;
        this.currentLrcIndex = -1;

        if (!song) {
            this.lrcLines = [];
            this.isLrcMode = false;
            if (syncBar) syncBar.classList.add('hidden');
            container.innerHTML = '<div class="cinema-lyrics-empty"><p>재생 중인 곡이 없습니다</p></div>';
            return;
        }

        if (!song.lyrics) {
            this.lrcLines = [];
            this.isLrcMode = false;
            if (syncBar) syncBar.classList.add('hidden');
            container.innerHTML = `
                <div class="cinema-lyrics-empty">
                    <p>등록된 가사가 없습니다</p>
                    <button class="cinema-fetch-lyrics-btn" id="cinema-btn-fetch-lyrics">✨ 온라인에서 싱크 가사 자동 찾기</button>
                </div>
            `;
            const fetchBtn = document.getElementById('cinema-btn-fetch-lyrics');
            if (fetchBtn) {
                fetchBtn.addEventListener('click', () => this._fetchLyricsInline(song, fetchBtn));
            }
            return;
        }

        const parsed = this._parseLRC(song.lyrics);
        this.lrcLines = parsed.lines;
        this.isLrcMode = parsed.isLrc;

        if (this.isLrcMode) {
            container.innerHTML = '<div class="cinema-lrc-wrapper"></div>';
            const wrapper = container.querySelector('.cinema-lrc-wrapper');

            const topSpacer = document.createElement('div');
            topSpacer.className = 'cinema-lrc-spacer';
            wrapper.appendChild(topSpacer);

            this.lrcLines.forEach((line, idx) => {
                const el = document.createElement('div');
                el.className = 'cinema-lrc-line';
                el.textContent = line.text || '♪';
                el.dataset.index = idx;
                el.addEventListener('click', () => {
                    if (line.time >= 0 && Player.audio) {
                        Player.audio.currentTime = line.time;
                        this._syncLyrics(line.time + Player._getCurrentLrcOffset());
                    }
                });
                wrapper.appendChild(el);
            });

            const bottomSpacer = document.createElement('div');
            bottomSpacer.className = 'cinema-lrc-spacer';
            wrapper.appendChild(bottomSpacer);

            if (syncBar) {
                syncBar.classList.remove('hidden');
                this._updateSyncOffsetUI(Player._getCurrentLrcOffset());
            }

            this._syncLyrics((Player.audio?.currentTime || 0) + Player._getCurrentLrcOffset());
        } else {
            if (syncBar) syncBar.classList.add('hidden');
            container.innerHTML = `<div class="cinema-plain-lyrics">${Player._escapeHtml(song.lyrics)}</div>`;
            container.scrollTop = 0;
        }
    },

    async _fetchLyricsInline(song, btn) {
        btn.textContent = '⏳ 싱크 가사 검색 중...';
        btn.disabled = true;
        try {
            const res = await fetch(`/api/songs/${song.id}/fetch-lyrics`);
            const data = await res.json();
            if (res.ok && data.success && data.lyrics) {
                song.lyrics = data.lyrics;
                if (window.Library && Array.isArray(Library.songs)) {
                    const libSong = Library.songs.find(s => s.id === song.id);
                    if (libSong) libSong.lyrics = data.lyrics;
                }
                this.syncLyricsPanel(true);
                if (window.App) App.showToast('✨ 가사를 찾아 바로 적용했습니다!');
            } else {
                btn.textContent = '가사를 찾지 못했습니다 (다시 시도)';
                btn.disabled = false;
            }
        } catch (e) {
            console.error('풀스크린 가사 검색 오류:', e);
            btn.textContent = '오류 발생 (다시 시도)';
            btn.disabled = false;
        }
    },

    _syncLyrics(currentTime) {
        if (!this.lrcLines.length) return;

        let activeIndex = -1;
        for (let i = 0; i < this.lrcLines.length; i++) {
            if (this.lrcLines[i].time <= currentTime) {
                activeIndex = i;
            } else {
                break;
            }
        }

        if (activeIndex === this.currentLrcIndex) return;
        this.currentLrcIndex = activeIndex;

        const container = document.getElementById('cinema-lyrics-content');
        if (!container) return;
        const lines = container.querySelectorAll('.cinema-lrc-line');

        lines.forEach((line, idx) => {
            line.classList.remove('active', 'past');
            if (idx === activeIndex) {
                line.classList.add('active');
            } else if (idx < activeIndex) {
                line.classList.add('past');
            }
        });

        if (activeIndex >= 0 && lines[activeIndex]) {
            const activeLine = lines[activeIndex];
            const containerRect = container.getBoundingClientRect();
            const lineRect = activeLine.getBoundingClientRect();
            const scrollTarget = container.scrollTop
                + (lineRect.top - containerRect.top)
                - containerRect.height * 0.42
                + lineRect.height / 2;

            container.scrollTo({
                top: scrollTarget,
                behavior: 'smooth'
            });
        }
    },

    _updateSyncOffsetUI(offset) {
        const el = document.getElementById('cinema-sync-val');
        if (el) el.textContent = `${offset > 0 ? '+' : ''}${offset.toFixed(1)}s`;
    },

    // ─── 시네마 대기열 패널 ───

    syncQueue() {
        if (this.mode !== 'queue') return;
        const listEl = document.getElementById('cinema-queue-list');
        const countEl = document.getElementById('cinema-queue-count');
        if (!listEl) return;

        const upcoming = [];
        if (Player.isShuffle) {
            const startPos = Player.shufflePos + 1;
            for (let p = startPos; p < Player.shuffleOrder.length && upcoming.length < 40; p++) {
                const qIdx = Player.shuffleOrder[p];
                if (Player.queue[qIdx]) upcoming.push({ song: Player.queue[qIdx], qIdx });
            }
        } else {
            for (let i = Player.currentIndex + 1; i < Player.queue.length && upcoming.length < 40; i++) {
                upcoming.push({ song: Player.queue[i], qIdx: i });
            }
        }

        if (countEl) countEl.textContent = upcoming.length ? `${upcoming.length}곡 대기 중` : '';

        if (!upcoming.length) {
            listEl.innerHTML = '<div class="cinema-lyrics-empty"><p>다음에 재생할 곡이 없습니다</p></div>';
            return;
        }

        listEl.innerHTML = upcoming.map(({ song, qIdx }) => `
            <div class="cinema-queue-item" data-index="${qIdx}">
                <div class="cinema-queue-thumb">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                    <img src="/api/songs/${song.id}/cover" loading="lazy" decoding="async" alt="" onerror="this.style.display='none'">
                </div>
                <div class="cinema-queue-item-info">
                    <div class="cinema-queue-item-title">${Player._escapeHtml(song.title || '알 수 없는 곡')}</div>
                    <div class="cinema-queue-item-artist">${Player._escapeHtml(song.artist || '')}</div>
                </div>
            </div>
        `).join('');

        listEl.querySelectorAll('.cinema-queue-item').forEach(item => {
            item.addEventListener('click', () => {
                Player._playQueueItemByIndex(parseInt(item.dataset.index));
            });
        });
    },

    // ─── 시네마 진행 바 / 볼륨 바 드래그 (마우스 + 터치) ───

    _getClientX(e) {
        if (e.touches && e.touches.length > 0) return e.touches[0].clientX;
        if (e.changedTouches && e.changedTouches.length > 0) return e.changedTouches[0].clientX;
        return e.clientX;
    },

    _onSeekStart(e) {
        if (!Player.audio || !Player.audio.src) return;
        const isTouch = e.type === 'touchstart';
        if (isTouch) e.preventDefault();

        const bar = document.getElementById('cinema-progress-bar');
        bar.classList.add('dragging');
        this.isSeeking = true;
        this._applySeek(e);

        const onMove = (ev) => {
            if (isTouch) ev.preventDefault();
            this._applySeek(ev);
        };
        const onEnd = () => {
            this.isSeeking = false;
            bar.classList.remove('dragging');
            if (isTouch) {
                document.removeEventListener('touchmove', onMove);
                document.removeEventListener('touchend', onEnd);
                document.removeEventListener('touchcancel', onEnd);
            } else {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onEnd);
            }
        };

        if (isTouch) {
            document.addEventListener('touchmove', onMove, { passive: false });
            document.addEventListener('touchend', onEnd);
            document.addEventListener('touchcancel', onEnd);
        } else {
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onEnd);
        }
    },

    _applySeek(e) {
        const bar = document.getElementById('cinema-progress-bar');
        const rect = bar.getBoundingClientRect();
        if (!rect.width) return;
        const pct = Math.max(0, Math.min(1, (this._getClientX(e) - rect.left) / rect.width));
        const time = pct * (Player.audio.duration || 0);

        Player.audio.currentTime = time;
        document.getElementById('cinema-progress-fill').style.width = `${pct * 100}%`;
        document.getElementById('cinema-progress-thumb').style.left = `${pct * 100}%`;
        document.getElementById('cinema-current-time').textContent = Player._formatTime(time);

        if (this.isLrcMode && this.mode === 'lyrics') {
            this._syncLyrics(time + Player._getCurrentLrcOffset());
        }
    },

    _onVolumeStart(e) {
        const isTouch = e.type === 'touchstart';
        if (isTouch) e.preventDefault();
        this._applyVolume(e);

        const onMove = (ev) => {
            if (isTouch) ev.preventDefault();
            this._applyVolume(ev);
        };
        const onEnd = () => {
            if (isTouch) {
                document.removeEventListener('touchmove', onMove);
                document.removeEventListener('touchend', onEnd);
                document.removeEventListener('touchcancel', onEnd);
            } else {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onEnd);
            }
        };

        if (isTouch) {
            document.addEventListener('touchmove', onMove, { passive: false });
            document.addEventListener('touchend', onEnd);
            document.addEventListener('touchcancel', onEnd);
        } else {
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onEnd);
        }
    },

    _applyVolume(e) {
        const bar = document.getElementById('cinema-volume-bar');
        const rect = bar.getBoundingClientRect();
        if (!rect.width) return;
        const pct = Math.max(0, Math.min(1, (this._getClientX(e) - rect.left) / rect.width));
        Player.setVolume(pct);
        this.syncVolume();
    },

    // ─── 초경량 60fps 오디오 스펙트럼 비주얼라이저 ───

    _draw() {
        if (!this.isActive) return;
        this.animationId = requestAnimationFrame(() => this._draw());

        const width = this._canvasW;
        const height = this._canvasH;
        const ctx = this.ctx;
        ctx.clearRect(0, 0, width, height);

        if (!Player.isPlaying) {
            return;
        }
        const hasRealAnalyser = !!Equalizer.analyser;
        if (!hasRealAnalyser && window.Equalizer && !Equalizer.isMobileBypass) {
            Equalizer.resume();
        }

        const isFullSpectrum = this.mode === 'visualizer';
        const barCount = isFullSpectrum ? 64 : 48;
        const totalWidth = width * (isFullSpectrum ? 0.9 : 0.96);
        const gap = isFullSpectrum ? 4 : 6;
        const barWidth = Math.max(3, (totalWidth - gap * (barCount - 1)) / barCount);
        const startX = (width - (barWidth * barCount + gap * (barCount - 1))) / 2;
        const maxBarHeight = height * (isFullSpectrum ? 0.92 : 0.52);

        let bufferLength = 0;
        if (Equalizer.analyser) {
            bufferLength = Equalizer.analyser.frequencyBinCount;
            if (!this._freqData || this._freqData.length !== bufferLength) {
                this._freqData = new Uint8Array(bufferLength);
            }
            Equalizer.analyser.getByteFrequencyData(this._freqData);
        }

        // 낮은 볼륨으로 들을 때도 스펙트럼 막대가 시각적으로 살아 움직이도록 게인 보정
        const vol = Player.volume || 1;
        const volBoost = Player.isMuted ? 0 : Math.min(2.2, 0.95 / Math.max(0.28, vol));

        if (this.prevBarHeights.length !== barCount) {
            this.prevBarHeights = new Array(barCount).fill(0);
        }

        // 프레임당 1회만 fillStyle 설정 (기존 매 막대 createLinearGradient 제거)
        ctx.fillStyle = isFullSpectrum
            ? (this._cachedFullGrad || '#a78bfa')
            : (this._cachedAmbientGrad || 'rgba(255,255,255,0.65)');

        const radius = Math.min(barWidth * 0.5, 4);
        const curSong = (typeof Player.currentSong === 'function') ? Player.currentSong() : null;
        const songSeed = curSong ? ((Number(curSong.id) || 1) * 2654435761 >>> 0) : 1337;
        const genreStr = String((curSong && curSong.genre) || '').toLowerCase();
        const isEnergetic = /dance|pop|hip|rap|rock|metal|electro|edm|k-pop|j-pop|house|club/.test(genreStr);
        const isCalm = /ballad|classical|jazz|acoustic|piano|lounge|발라드/.test(genreStr);
        const bpm = (curSong && Number(curSong.bpm) >= 55 && Number(curSong.bpm) <= 210)
            ? Number(curSong.bpm)
            : (isCalm ? (70 + (songSeed % 22)) : (isEnergetic ? (114 + (songSeed % 28)) : (92 + (songSeed % 34))));
        const audioSec = (Player.audio && Number.isFinite(Player.audio.currentTime))
            ? Player.audio.currentTime
            : (performance.now() * 0.001);
        const beatPhase = (audioSec * bpm) / 60;
        const beatPulse = Math.pow(Math.max(0, Math.cos(beatPhase * Math.PI)), isEnergetic ? 4 : 2.2);
        const halfBeat = Math.pow(Math.max(0, Math.sin(beatPhase * Math.PI * 0.5 + (songSeed % 7))), 2);
        // 곡 진행 구간(인트로·절·후렴)에 따른 자연스러운 에너지 변화
        const sectionEnergy = 0.72 + 0.28 * Math.sin(audioSec * 0.17 + (songSeed % 13));
        const p1 = ((songSeed % 97) / 97) * Math.PI * 2;
        const p2 = (((songSeed >> 7) % 89) / 89) * Math.PI * 2;
        const p3 = (((songSeed >> 14) % 83) / 83) * Math.PI * 2;
        const bassWeight = isEnergetic ? 0.92 : (isCalm ? 0.52 : 0.72);
        const energyScale = isCalm ? 0.72 : (isEnergetic ? 1.0 : 0.86);

        ctx.beginPath();

        for (let i = 0; i < barCount; i++) {
            let rawVal = 0;
            if (bufferLength > 0) {
                const sampleIdx = Math.min(bufferLength - 1, Math.floor((i / barCount) * bufferLength * 0.68));
                rawVal = Math.min(1, (this._freqData[sampleIdx] / 255) * volBoost);
            } else {
                // 모바일 백그라운드 재생 보호 모드: 곡별 ID·BPM·장르·재생 시점 기반 멀티밴드 리듬 스펙트럼
                const norm = i / Math.max(1, barCount - 1);
                const band = norm < 0.28 ? 'bass' : (norm < 0.72 ? 'mid' : 'high');
                const f1 = Math.sin(audioSec * (2.6 + (songSeed % 5) * 0.45) + i * (0.29 + (songSeed % 3) * 0.09) + p1);
                const f2 = Math.cos(audioSec * (4.8 + (songSeed % 4) * 0.6) - i * (0.42 + (songSeed % 4) * 0.07) + p2);
                const f3 = Math.sin(audioSec * (7.9 + (songSeed % 6) * 0.5) + i * 0.71 + p3);
                let val;
                if (band === 'bass') {
                    const bassEnv = 1 - (norm / 0.28) * 0.25;
                    val = (0.24 + 0.52 * beatPulse * bassWeight + 0.16 * (f1 * 0.5 + 0.5)) * bassEnv;
                } else if (band === 'mid') {
                    const midCenter = 1 - Math.abs(norm - 0.5) * 1.1;
                    val = 0.20 + 0.34 * halfBeat + 0.24 * (f1 * 0.5 + 0.5) + 0.16 * (f2 * 0.5 + 0.5) * midCenter;
                } else {
                    const highTaper = 1 - ((norm - 0.72) / 0.28) * 0.45;
                    val = (0.14 + 0.32 * Math.abs(f3) + 0.22 * (f2 * 0.5 + 0.5) + 0.18 * beatPulse * 0.5) * highTaper;
                }
                rawVal = Math.max(0.06, Math.min(0.95, val * sectionEnergy * energyScale));
            }
            const targetH = Math.pow(rawVal, 1.05) * maxBarHeight;

            // 즉각적인 비트 반응(상승 0.72) + 부드러운 하강(0.28)
            const prev = this.prevBarHeights[i];
            const h = targetH > prev
                ? prev + (targetH - prev) * 0.72
                : prev + (targetH - prev) * 0.28;
            this.prevBarHeights[i] = h;

            if (h < 2) continue;

            const x = startX + i * (barWidth + gap);
            const y = height - h;
            const r = Math.min(radius, h * 0.5);

            ctx.moveTo(x + r, y);
            ctx.lineTo(x + barWidth - r, y);
            ctx.quadraticCurveTo(x + barWidth, y, x + barWidth, y + r);
            ctx.lineTo(x + barWidth, height);
            ctx.lineTo(x, height);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
        }

        // 모든 막대를 단일 fill() 드로우 콜로 한 번에 렌더링
        ctx.fill();
    }
};
