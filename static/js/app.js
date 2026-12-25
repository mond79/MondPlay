/**
 * Mond Play — 메인 앱 모듈
 * 초기화, 네비게이션, 설정, 라우팅을 관리합니다.
 */

const App = {
    currentView: null,
    history: [],
    historyIndex: -1,
    toastTimer: null,

    async init() {
        // 최상위 const 모듈들을 window에 명시적으로 등록 (window.Equalizer / window.Visualizer 등 참조 호환)
        Object.assign(window, {
            App,
            Player,
            Library,
            Equalizer,
            Visualizer,
            ColorTheme,
            MiniPlayer,
            SongInfo,
            Playlist,
            ContextMenu,
            Stats,
            ...(typeof Wrapped !== 'undefined' ? { Wrapped } : {})
        });

        // 앱 컨테이너를 처음엔 숨겨두고 준비 완료 후 부드럽게 페이드인
        const appEl = document.getElementById('app');
        appEl.style.opacity = '0';
        appEl.style.transition = 'opacity 0.35s ease';

        // 다국어 사전 최우선 로드 (DOM 표시 전에 언어 적용)
        if (typeof I18n !== 'undefined') {
            await I18n.init();
        }

        // 모듈 초기화
        ColorTheme.init();
        Player.init();
        Equalizer.init();
        MiniPlayer.init();
        Visualizer.init();
        ContextMenu.init();
        SongInfo.init();
        Playlist.init();

        // 네비게이션 바인딩
        this._bindNavigation();
        this._bindSettings();
        this._bindAppearanceSettings();
        this._bindLanguageSettings();
        this._bindSoftwareUpdate();
        this._bindSearch();
        this._bindMusicUpload();
        this._bindMobileConnect();
        this._bindLibraryHealth();
        this._bindAutoWatcher();
        this._bindClientHeartbeat();

        // 데이터 로딩
        await this._loadInitialData();

        // 모두 준비됐으면 부드럽게 나타내기
        requestAnimationFrame(() => {
            appEl.style.opacity = '1';
        });
    },

    _bindNavigation() {
        // 사이드바 및 모바일 하단 네비게이션
        document.querySelectorAll('.nav-item[data-view], .mob-nav-item[data-view]').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const view = item.dataset.view;
                this.navigate(view);

                // 활성 상태
                document.querySelectorAll('.nav-item, .mob-nav-item').forEach(n => n.classList.remove('active'));
                document.querySelectorAll('.playlist-nav-item').forEach(n => n.classList.remove('active'));
                
                // 동일한 view를 가리키는 모든 버튼 활성화
                document.querySelectorAll(`.nav-item[data-view="${view}"], .mob-nav-item[data-view="${view}"]`).forEach(n => n.classList.add('active'));
            });
        });
        
        // 모바일 설정 버튼
        const mobSettingsBtn = document.querySelector('.mob-nav-item.btn-settings');
        if (mobSettingsBtn) {
            mobSettingsBtn.addEventListener('click', (e) => {
                e.preventDefault();
                document.getElementById('settings-overlay').classList.remove('hidden');
                
                // 현재 활성화된 탭 유지
                document.querySelectorAll('.mob-nav-item').forEach(n => n.classList.remove('active'));
                mobSettingsBtn.classList.add('active');
            });
        }

        // 뒤로/앞으로
        document.getElementById('btn-back').addEventListener('click', () => this.goBack());
        document.getElementById('btn-forward').addEventListener('click', () => this.goForward());
    },

    _bindSettings() {
        // 설정 열기
        document.getElementById('btn-settings').addEventListener('click', () => {
            document.getElementById('settings-overlay').classList.remove('hidden');
            this._loadFolders();
        });

        // 설정 닫기
        document.getElementById('btn-close-settings').addEventListener('click', () => {
            document.getElementById('settings-overlay').classList.add('hidden');
        });

        document.getElementById('settings-overlay').addEventListener('click', (e) => {
            if (e.target.id === 'settings-overlay') {
                document.getElementById('settings-overlay').classList.add('hidden');
            }
        });

        // 폴더 추가
        document.getElementById('btn-add-folder').addEventListener('click', () => this._addFolder());
        document.getElementById('folder-path-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this._addFolder();
        });

        // 폴더 추가: 찾아보기 버튼 (웹 모달 띄우기)
        document.getElementById('btn-browse-folder').addEventListener('click', () => {
            this._openDirBrowser();
        });

        // 환영 화면 폴더 추가
        document.getElementById('btn-add-folder-welcome').addEventListener('click', () => {
            document.getElementById('settings-overlay').classList.remove('hidden');
            this._loadFolders();
        });

        // 전체 스캔
        document.getElementById('btn-scan-all').addEventListener('click', () => this._scanAll());

        // 깨진 한글 태그 일괄 복구
        const fixEncBtn = document.getElementById('btn-fix-encoding');
        if (fixEncBtn) {
            fixEncBtn.addEventListener('click', async () => {
                const origHtml = fixEncBtn.innerHTML;
                fixEncBtn.disabled = true;
                fixEncBtn.textContent = '⏳ 깨진 한글 태그 복구 중...';
                try {
                    const res = await fetch('/api/settings/fix-encoding', { method: 'POST' });
                    const data = await res.json();
                    if (res.ok && data.success) {
                        if (data.fixed_count > 0) {
                            await Promise.all([
                                Library.loadSongs(),
                                Library.loadAlbums(),
                                Library.loadArtists(),
                                Playlist.loadPlaylists()
                            ]);
                            this.refreshCurrentView();
                            this.showToast(`✨ 깨진 한글 태그 ${data.fixed_count}곡을 정상 복구했습니다!`, 3600);
                        } else {
                            this.showToast('깨진 한글 태그가 있는 곡이 없습니다 👍');
                        }
                    } else {
                        this.showToast(data.error || '복구 중 오류가 발생했습니다.');
                    }
                } catch (e) {
                    console.error('한글 인코딩 복구 오류:', e);
                    this.showToast('인코딩 복구 중 오류가 발생했습니다.');
                } finally {
                    fixEncBtn.innerHTML = origHtml;
                    fixEncBtn.disabled = false;
                }
            });
        }

        // 보관함 완전 초기화
        document.getElementById('btn-reset-library').addEventListener('click', async () => {
            if (confirm('정말로 보관함의 모든 곡 정보를 초기화하시겠습니까?\n(알림: 실제 음악 파일은 디스크에서 삭제되지 않습니다)')) {
                try {
                    await fetch('/api/settings/reset', { method: 'POST' });
                    this.showToast('보관함이 초기화되었습니다. 다시 스캔해주세요.');
                    document.getElementById('settings-overlay').classList.add('hidden');
                    // 모든 뷰 비우기
                    Library.songs = [];
                    Library.albums = [];
                    Library.artists = [];
                    this.refreshCurrentView();
                    // 환영 화면 표시
                    document.getElementById('welcome-screen').classList.remove('hidden');
                } catch (e) {
                    console.error('보관함 초기화 오류:', e);
                    this.showToast('초기화 중 오류가 발생했습니다.');
                }
            }
        });
        // 볼륨 노멀라이제이션 토글
        const normToggle = document.getElementById('norm-toggle');
        // 저장된 상태 복원
        normToggle.checked = localStorage.getItem('mp-norm') === 'true';
        normToggle.addEventListener('change', (e) => {
            Equalizer.toggleNormalization(e.target.checked);
            App.showToast(e.target.checked ? '볼륨 노멀라이제이션 ON' : '볼륨 노멀라이제이션 OFF');
        });

        // 스마트 크로스페이드 슬라이더
        const cfSlider = document.getElementById('crossfade-slider');
        const cfVal = document.getElementById('crossfade-val');
        const renderCfLabel = (v) => {
            if (!cfVal) return;
            cfVal.textContent = v > 0 ? t('settings.crossfadeSec', { sec: v }, `${v}초`) : t('settings.crossfadeOff', null, '해제');
        };
        if (cfSlider && cfVal) {
            const savedCf = parseInt(localStorage.getItem('mp-crossfade')) || 0;
            cfSlider.value = savedCf;
            renderCfLabel(savedCf);

            cfSlider.addEventListener('input', (e) => {
                const val = parseInt(e.target.value) || 0;
                renderCfLabel(val);
                Player.setCrossfade(val);
            });
            cfSlider.addEventListener('change', (e) => {
                const val = parseInt(e.target.value) || 0;
                this.showToast(val > 0 ? `${t('settings.crossfadeTitle')}: ${t('settings.crossfadeSec', { sec: val })}` : `${t('settings.crossfadeTitle')}: ${t('settings.crossfadeOff')}`);
            });
            window.addEventListener('mondplay:langchange', () => {
                renderCfLabel(parseInt(cfSlider.value) || 0);
            });
        }
    },

    _bindSearch() {
        let searchTimer = null;
        const input = document.getElementById('search-input');

        input.addEventListener('input', () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => {
                const query = input.value.trim();
                if (query.length >= 2) {
                    Library.showSearchResults(query);
                } else if (query.length === 0) {
                    this.refreshCurrentView();
                }
            }, 300);
        });

        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const query = input.value.trim();
                if (query) {
                    Library.showSearchResults(query);
                }
            }
        });
    },

    async _loadInitialData() {
        // 음악 폴더 확인
        const foldersRes = await fetch('/api/settings/folders');
        const folders = await foldersRes.json();

        if (folders.length === 0) {
            // 폴더 없음 → 환영 화면
            document.getElementById('welcome-screen').classList.remove('hidden');
            return;
        }

        // 로딩 화면
        document.getElementById('welcome-screen').classList.add('hidden');
        document.getElementById('loading-screen').classList.remove('hidden');

        // 라이브러리 로딩
        await Promise.all([
            Library.loadSongs(),
            Library.loadAlbums(),
            Library.loadArtists(),
            Playlist.loadPlaylists()
        ]);

        document.getElementById('loading-screen').classList.add('hidden');

        if (Library.songs.length === 0) {
            // 곡 없음 → 스캔 유도
            document.getElementById('welcome-screen').classList.remove('hidden');
            document.querySelector('.welcome-content p').textContent = t('welcome.noSongs');
            const btnLabel = document.querySelector('#btn-add-folder-welcome span');
            if (btnLabel) btnLabel.textContent = t('welcome.scanInSettings');
            return;
        }

        // 기본 뷰: 노래
        this.navigate('songs');
    },

    // ─── 네비게이션 ───

    navigate(viewName) {
        switch (viewName) {
            case 'songs':
                Library.showSongsView();
                this.currentView = { type: 'songs' };
                break;
            case 'albums':
                Library.renderAlbums();
                this.currentView = { type: 'albums' };
                break;
            case 'artists':
                Library.renderArtists();
                this.currentView = { type: 'artists' };
                break;
            case 'liked':
                Library.showLikedSongs();
                this.currentView = { type: 'liked' };
                break;
            case 'recent':
                this.showSmartPlaylist('recent', t('nav.recent'), '/api/smart/recent');
                this.currentView = { type: 'recent' };
                break;
            case 'most-played':
                this.showSmartPlaylist('most-played', t('nav.mostPlayed'), '/api/smart/most-played');
                this.currentView = { type: 'most-played' };
                break;
            case 'recently-played':
                this.showSmartPlaylist('recently-played', t('nav.recentlyPlayed'), '/api/smart/recently-played');
                this.currentView = { type: 'recently-played' };
                break;
            case 'stats':
                Stats.render();
                this.currentView = { type: 'stats' };
                break;
            case 'wrapped':
                Wrapped.show();
                // do not push history or change background view
                return;
        }

        this.pushHistory({ view: viewName });
    },

    refreshCurrentView() {
        if (!this.currentView) return;

        switch (this.currentView.type) {
            case 'songs': Library.showSongsView(); break;
            case 'albums': Library.renderAlbums(); break;
            case 'artists': Library.renderArtists(); break;
            case 'liked': Library.showLikedSongs(); break;
            case 'recent': this.showSmartPlaylist('recent', '최근 추가', '/api/smart/recent'); break;
            case 'most-played': this.showSmartPlaylist('most-played', '자주 들은 곡', '/api/smart/most-played'); break;
            case 'recently-played': this.showSmartPlaylist('recently-played', '최근 재생', '/api/smart/recently-played'); break;
            case 'stats': Stats.render(); break;
            case 'playlist':
                if (this.currentView.id) {
                    Playlist.showPlaylistView(this.currentView.id);
                }
                break;
        }
    },

    pushHistory(state) {
        this.historyIndex++;
        this.history = this.history.slice(0, this.historyIndex);
        this.history.push(state);
    },

    goBack() {
        if (this.historyIndex > 0) {
            this.historyIndex--;
            const state = this.history[this.historyIndex];
            this._restoreState(state);
        }
    },

    goForward() {
        if (this.historyIndex < this.history.length - 1) {
            this.historyIndex++;
            const state = this.history[this.historyIndex];
            this._restoreState(state);
        }
    },

    _restoreState(state) {
        if (state.view === 'album-detail') {
            Library.showAlbumDetail(state.album, state.artist);
        } else if (state.view === 'artist-detail') {
            Library.showArtistDetail(state.artist);
        } else {
            this.navigate(state.view);
        }
    },

    // ─── 스마트 플레이리스트 ───

    async showSmartPlaylist(type, title, apiUrl) {
        Library._hideAllViews();
        const viewId = `view-${type}`;
        const view = document.getElementById(viewId);
        view.classList.remove('hidden');

        try {
            const res = await fetch(apiUrl);
            const songs = await res.json();

            const countId = type === 'most-played' ? 'most-played-count'
                          : type === 'recently-played' ? 'recently-played-count'
                          : 'recent-count';
            document.getElementById(countId).textContent = `${songs.length}곡`;

            const containerId = type === 'most-played' ? 'most-played-songs-list'
                              : type === 'recently-played' ? 'recently-played-songs-list'
                              : 'recent-songs-list';
            const container = document.getElementById(containerId);

            const showPlays = type === 'most-played';
            Library.renderSongs(songs, container, {
                showGenre: false, showYear: false, showPlays
            });
        } catch (e) {
            console.error(`스마트 플레이리스트 로딩 오류 (${type}):`, e);
        }
    },

    // ─── 설정 ───

    async _loadFolders() {
        const container = document.getElementById('folder-list');
        container.innerHTML = '';

        const res = await fetch('/api/settings/folders');
        if (!res.ok) {
            const note = document.createElement('p');
            note.style.cssText = 'color: var(--text-tertiary); font-size: 13px; text-align: center; padding: 12px;';
            note.textContent = 'PC(localhost)에서만 음악 폴더를 관리할 수 있습니다';
            container.appendChild(note);
            return;
        }
        const folders = await res.json();
        if (!Array.isArray(folders)) return;

        folders.forEach(folder => {
            const item = document.createElement('div');
            item.className = 'folder-item';

            const pathSpan = document.createElement('span');
            pathSpan.textContent = folder.path || '';

            const removeBtn = document.createElement('button');
            removeBtn.className = 'btn-icon';
            removeBtn.dataset.folderId = String(folder.id);
            removeBtn.title = '제거';
            removeBtn.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
            `;
            removeBtn.addEventListener('click', async () => {
                const delRes = await fetch(`/api/settings/folders/${folder.id}`, { method: 'DELETE' });
                if (delRes.ok) {
                    this._loadFolders();
                    this.showToast('폴더가 제거되었습니다');
                } else {
                    const err = await delRes.json().catch(() => ({}));
                    this.showToast(err.error || '폴더 제거에 실패했습니다');
                }
            });

            item.appendChild(pathSpan);
            item.appendChild(removeBtn);
            container.appendChild(item);
        });

        if (folders.length === 0) {
            container.innerHTML = '<p style="color: var(--text-tertiary); font-size: 13px; text-align: center; padding: 12px;">등록된 폴더가 없습니다</p>';
        }
    },

    async _addFolder() {
        const input = document.getElementById('folder-path-input');
        const path = input.value.trim();

        if (!path) {
            this.showToast('폴더 경로를 입력하세요');
            return;
        }

        const res = await fetch('/api/settings/folders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path })
        });

        const data = await res.json();

        if (res.ok) {
            input.value = '';
            this._loadFolders();
            this.showToast('폴더가 추가되었습니다. 스캔을 시작합니다...');
            await this._scanAll();
        } else {
            this.showToast(data.error || '폴더 추가에 실패했습니다');
        }
    },

    async _scanAll() {
        const scanBtn = document.getElementById('btn-scan-all');
        const progressContainer = document.getElementById('scan-progress-container');
        const progressBar = document.getElementById('scan-progress-bar');
        const statusText = document.getElementById('scan-status-text');
        const countText = document.getElementById('scan-count-text');

        // 입력창에 폴더 경로를 적어두고 [추가] 버튼을 깜빡 누르지 않은 경우 자동으로 먼저 등록
        const folderInput = document.getElementById('folder-path-input');
        const pendingPath = folderInput ? folderInput.value.trim() : '';
        if (pendingPath) {
            try {
                const addRes = await fetch('/api/settings/folders', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path: pendingPath })
                });
                if (addRes.ok || addRes.status === 409) {
                    folderInput.value = '';
                    await this._loadFolders();
                } else {
                    const addErr = await addRes.json().catch(() => ({}));
                    if (addErr.error) this.showToast(addErr.error);
                }
            } catch (_) {}
        }

        scanBtn.disabled = true;
        scanBtn.style.display = 'none';
        progressContainer.style.display = 'block';

        statusText.innerHTML = '스캔 준비 중... <span id="scan-current-file" style="opacity: 0.6; margin-left: 6px;"></span>';
        progressBar.style.width = '0%';
        countText.textContent = '';

        try {
            const res = await fetch('/api/scan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
            });
            const data = await res.json();

            if (data.error) {
                this.showToast(data.error);
                this._resetScanUI();
                return;
            }

            // 폴링으로 진행 상황 추적
            const pollInterval = setInterval(async () => {
                try {
                    const statusRes = await fetch('/api/scan/status');
                    const status = await statusRes.json();

                    if (status.running) {
                        if (status.total > 0) {
                            const percent = Math.min(100, Math.round((status.current / status.total) * 100));
                            document.getElementById('scan-status-text').childNodes[0].nodeValue = '파일 스캔 중... ';
                            document.getElementById('scan-current-file').textContent = status.current_file || '';
                            countText.textContent = `${status.current} / ${status.total} (${percent}%)`;
                            progressBar.style.width = `${percent}%`;
                        } else {
                            document.getElementById('scan-status-text').childNodes[0].nodeValue = '디렉토리 검색 중... ';
                        }
                    } else {
                        // 스캔 완료
                        clearInterval(pollInterval);
                        this.showToast(`${status.scanned}곡을 스캔했습니다`);

                        // 라이브러리 새로고침
                        await Promise.all([
                            Library.loadSongs(),
                            Library.loadAlbums(),
                            Library.loadArtists(),
                            Playlist.loadPlaylists()
                        ]);

                        document.getElementById('welcome-screen').classList.add('hidden');
                        this._resetScanUI();
                        this.navigate('songs');

                        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
                        document.getElementById('nav-songs').classList.add('active');
                    }
                } catch (e) {
                    clearInterval(pollInterval);
                    this._resetScanUI();
                }
            }, 500);

        } catch (e) {
            console.error('스캔 오류:', e);
            this.showToast('스캔 중 오류가 발생했습니다');
            this._resetScanUI();
        }
    },

    _resetScanUI() {
        const scanBtn = document.getElementById('btn-scan-all');
        const progressContainer = document.getElementById('scan-progress-container');
        const progressBar = document.getElementById('scan-progress-bar');
        if (progressContainer) progressContainer.style.display = 'none';
        if (progressBar) progressBar.style.width = '0%';
        if (scanBtn) {
            scanBtn.disabled = false;
            scanBtn.style.display = '';
            this._resetScanButton(scanBtn);
        }
    },

    _resetScanButton(btn) {
        btn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            라이브러리 다시 스캔
        `;
    },

    // ─── 루나 스타일 음악 파일 첨부 & 드래그 앤 드롭 ───

    _bindMusicUpload() {
        this._pendingUploadFiles = [];
        this._isUploadingMusic = false;
        this._dragDepth = 0;

        const fileInput = document.getElementById('music-upload-input');
        const overlay = document.getElementById('upload-music-overlay');
        const dropzone = document.getElementById('upload-modal-dropzone');
        const globalDropOverlay = document.getElementById('music-drop-overlay');
        if (!fileInput || !overlay) return;

        const openPicker = () => {
            if (this._isUploadingMusic) return;
            fileInput.click();
        };

        // 1. 상단바 / 환영화면 / 설정 모달 첨부 버튼
        document.getElementById('btn-upload-music')?.addEventListener('click', () => {
            this._openUploadModal();
        });
        document.getElementById('btn-upload-music-welcome')?.addEventListener('click', () => {
            this._openUploadModal(true);
        });
        document.getElementById('btn-upload-music-settings')?.addEventListener('click', () => {
            document.getElementById('settings-overlay')?.classList.add('hidden');
            this._openUploadModal(true);
        });

        // 2. 모달 내부 버튼 및 드롭존
        document.getElementById('btn-close-upload-modal')?.addEventListener('click', () => this._closeUploadModal());
        document.getElementById('btn-cancel-upload-modal')?.addEventListener('click', () => this._closeUploadModal());
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) this._closeUploadModal();
        });
        document.getElementById('btn-add-more-music')?.addEventListener('click', openPicker);
        document.getElementById('btn-clear-upload-files')?.addEventListener('click', () => {
            if (this._isUploadingMusic) return;
            this._pendingUploadFiles = [];
            this._renderUploadFileList();
        });
        document.getElementById('btn-confirm-upload-music')?.addEventListener('click', () => this._submitUploadFiles());

        dropzone?.addEventListener('click', openPicker);
        dropzone?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openPicker();
            }
        });
        dropzone?.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.classList.add('drag-over');
        });
        dropzone?.addEventListener('dragleave', () => {
            dropzone.classList.remove('drag-over');
        });
        dropzone?.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this._dragDepth = 0;
            globalDropOverlay?.classList.add('hidden');
            dropzone.classList.remove('drag-over');
            if (e.dataTransfer?.files?.length) {
                this._addPendingUploadFiles(e.dataTransfer.files);
            }
        });

        // 3. 파일 선택 완료 처리 (Array.from 사전 스냅샷 후 input 초기화)
        fileInput.addEventListener('change', () => {
            const picked = Array.from(fileInput.files || []);
            fileInput.value = '';
            if (picked.length > 0) {
                this._addPendingUploadFiles(picked);
                overlay.classList.remove('hidden');
            }
        });

        // 4. 앱 전역 드래그 앤 드롭 (외부 파일 드래그만 반응, 내부 곡 순서 드래그와 충돌 없음)
        const hasDraggedFiles = (e) => {
            const types = e.dataTransfer?.types;
            return Boolean(types && Array.from(types).includes('Files'));
        };

        window.addEventListener('dragenter', (e) => {
            if (!hasDraggedFiles(e) || this._isUploadingMusic) return;
            e.preventDefault();
            this._dragDepth += 1;
            if (overlay.classList.contains('hidden')) {
                globalDropOverlay?.classList.remove('hidden');
            }
        });
        window.addEventListener('dragover', (e) => {
            if (!hasDraggedFiles(e)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
        });
        window.addEventListener('dragleave', (e) => {
            if (!hasDraggedFiles(e)) return;
            this._dragDepth = Math.max(0, this._dragDepth - 1);
            if (this._dragDepth === 0) {
                globalDropOverlay?.classList.add('hidden');
            }
        });
        window.addEventListener('drop', (e) => {
            if (!hasDraggedFiles(e)) return;
            e.preventDefault();
            this._dragDepth = 0;
            globalDropOverlay?.classList.add('hidden');
            if (this._isUploadingMusic) return;
            const dropped = Array.from(e.dataTransfer?.files || []);
            if (dropped.length > 0) {
                this._addPendingUploadFiles(dropped);
                overlay.classList.remove('hidden');
            }
        });

        // Esc로 모달 닫기
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !overlay.classList.contains('hidden')) {
                this._closeUploadModal();
            }
        });
    },

    // ─── 같은 Wi-Fi 모바일 · 아이패드 QR 연결 ───

    _bindMobileConnect() {
        const overlay = document.getElementById('mobile-connect-overlay');
        if (!overlay) return;

        const sidebarBtn = document.getElementById('btn-mobile-connect');
        const settingsBtn = document.getElementById('btn-settings-mobile-qr');
        const closeBtn = document.getElementById('btn-close-mobile-connect');
        const copyBtn = document.getElementById('btn-copy-mobile-url');
        const ipSelect = document.getElementById('mobile-connect-ip-select');

        if (sidebarBtn) {
            sidebarBtn.addEventListener('click', () => this._openMobileConnectModal());
        }
        if (settingsBtn) {
            settingsBtn.addEventListener('click', () => {
                document.getElementById('settings-overlay')?.classList.add('hidden');
                this._openMobileConnectModal();
            });
        }
        if (closeBtn) {
            closeBtn.addEventListener('click', () => overlay.classList.add('hidden'));
        }
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.classList.add('hidden');
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !overlay.classList.contains('hidden')) {
                overlay.classList.add('hidden');
            }
        });

        if (ipSelect) {
            ipSelect.addEventListener('change', () => {
                this._renderMobileConnectTarget(ipSelect.value, this._mobileConnectPort || 5000);
            });
        }

        if (copyBtn) {
            copyBtn.addEventListener('click', async () => {
                const url = document.getElementById('mobile-connect-url')?.textContent?.trim();
                if (!url || !url.startsWith('http')) return;
                try {
                    await navigator.clipboard.writeText(url);
                    this.showToast('접속 주소가 복사되었습니다 📋');
                } catch (_) {
                    this.showToast('주소를 직접 선택해 복사해 주세요');
                }
            });
        }

        // 설정 모달의 '모바일 · LAN 외부 접속 허용' 토글
        const lanToggle = document.getElementById('lan-access-toggle');
        if (lanToggle) {
            fetch('/api/auth/status')
                .then(r => (r.ok ? r.json() : null))
                .then(st => {
                    if (!st) return;
                    lanToggle.checked = st.lan_enabled !== false;
                    lanToggle.disabled = st.is_local === false;
                })
                .catch(() => {});

            lanToggle.addEventListener('change', async () => {
                const desired = lanToggle.checked;
                try {
                    const res = await fetch('/api/settings/lan-access', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ enabled: desired }),
                    });
                    if (!res.ok) {
                        lanToggle.checked = !desired;
                        return;
                    }
                    this.showToast(desired ? t('qr.lanToggledOn') : t('qr.lanToggledOff'));
                } catch (_) {
                    lanToggle.checked = !desired;
                }
            });
        }

        // 새 PIN 재발급 버튼 (기존 외부 기기 세션 및 QR 즉시 만료)
        const rotatePinBtn = document.getElementById('btn-rotate-lan-pin');
        if (rotatePinBtn) {
            rotatePinBtn.addEventListener('click', async () => {
                rotatePinBtn.disabled = true;
                try {
                    const res = await fetch('/api/settings/lan-pin/rotate', { method: 'POST' });
                    const data = await res.json();
                    if (res.ok && data.pin) {
                        const pinEl = document.getElementById('mobile-connect-pin');
                        if (pinEl) pinEl.textContent = data.pin;
                        const activeIp = ipSelect && !ipSelect.parentElement.classList.contains('hidden')
                            ? ipSelect.value
                            : (this._mobileConnectActiveIp || '127.0.0.1');
                        this._renderMobileConnectTarget(activeIp, this._mobileConnectPort || 5000);
                        this.showToast(t('qr.pinRotated'));
                    }
                } catch (_) {
                    this.showToast('PIN 재발급 중 오류가 발생했습니다');
                } finally {
                    rotatePinBtn.disabled = false;
                }
            });
        }
    },

    async _openMobileConnectModal() {
        const overlay = document.getElementById('mobile-connect-overlay');
        const urlEl = document.getElementById('mobile-connect-url');
        const ipRow = document.getElementById('mobile-connect-ip-row');
        const ipSelect = document.getElementById('mobile-connect-ip-select');
        const pinRow = document.getElementById('mobile-connect-pin-row');
        const pinEl = document.getElementById('mobile-connect-pin');
        const pinHint = document.getElementById('mobile-connect-pin-hint');
        const disabledNotice = document.getElementById('mobile-connect-disabled-notice');
        if (!overlay) return;

        overlay.classList.remove('hidden');
        if (urlEl) urlEl.textContent = t('qr.loading');

        try {
            const res = await fetch('/api/network/info');
            const info = await res.json();
            this._mobileConnectPort = info.port || 5000;
            const ips = Array.isArray(info.ips) && info.ips.length ? info.ips : [info.primary_ip || '127.0.0.1'];
            this._mobileConnectActiveIp = ips[0];

            if (disabledNotice) {
                disabledNotice.classList.toggle('hidden', info.lan_enabled !== false);
            }
            if (pinRow && pinEl) {
                if (info.pin) {
                    pinEl.textContent = info.pin;
                    pinRow.classList.remove('hidden');
                    if (pinHint) pinHint.classList.remove('hidden');
                } else {
                    pinRow.classList.add('hidden');
                    if (pinHint) pinHint.classList.add('hidden');
                }
            }

            if (info.public_url) {
                if (ipRow) ipRow.classList.add('hidden');
                const qrImg = document.getElementById('mobile-connect-qr-img');
                if (urlEl) urlEl.textContent = info.public_url;
                if (qrImg) qrImg.src = `/api/network/qr?t=${Date.now()}`;
                return;
            }

            if (ipRow && ipSelect) {
                if (ips.length > 1) {
                    ipSelect.innerHTML = '';
                    ips.forEach(ip => {
                        const opt = document.createElement('option');
                        opt.value = ip;
                        opt.textContent = ip;
                        ipSelect.appendChild(opt);
                    });
                    ipRow.classList.remove('hidden');
                } else {
                    ipRow.classList.add('hidden');
                }
            }

            this._renderMobileConnectTarget(ips[0], this._mobileConnectPort);
        } catch (err) {
            console.error('모바일 연결 정보 조회 오류:', err);
            if (urlEl) urlEl.textContent = '주소를 불러오지 못했습니다';
        }
    },

    _renderMobileConnectTarget(ip, port) {
        this._mobileConnectActiveIp = ip;
        const urlEl = document.getElementById('mobile-connect-url');
        const qrImg = document.getElementById('mobile-connect-qr-img');
        const url = `http://${ip}:${port}`;
        if (urlEl) urlEl.textContent = url;
        if (qrImg) {
            qrImg.src = `/api/network/qr?ip=${encodeURIComponent(ip)}&t=${Date.now()}`;
        }
    },

    // ─── 보관함 건강 검진 (중복곡 · 유령곡 · 누락 태그) ───

    _healthData: null,
    _healthActiveTab: 'duplicates',
    _healthSelectedDupIds: new Set(),

    _bindLibraryHealth() {
        const overlay = document.getElementById('library-health-overlay');
        if (!overlay) return;

        const openBtn = document.getElementById('btn-open-health-check');
        const closeBtn = document.getElementById('btn-close-health');
        const refreshBtn = document.getElementById('btn-refresh-health');
        const actionBtn = document.getElementById('btn-health-action');

        if (openBtn) {
            openBtn.addEventListener('click', () => {
                document.getElementById('settings-overlay')?.classList.add('hidden');
                this._openLibraryHealth();
            });
        }
        if (closeBtn) {
            closeBtn.addEventListener('click', () => overlay.classList.add('hidden'));
        }
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.classList.add('hidden');
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !overlay.classList.contains('hidden')) {
                const songInfoOpen = !document.getElementById('song-info-overlay')?.classList.contains('hidden');
                if (!songInfoOpen) overlay.classList.add('hidden');
            }
        });

        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this._loadLibraryHealth());
        }

        overlay.querySelectorAll('.health-tab-card').forEach(btn => {
            btn.addEventListener('click', () => {
                this._healthActiveTab = btn.dataset.healthTab || 'duplicates';
                overlay.querySelectorAll('.health-tab-card').forEach(b => {
                    b.classList.toggle('active', b === btn);
                });
                this._renderHealthTab();
            });
        });

        if (actionBtn) {
            actionBtn.addEventListener('click', () => this._handleHealthPrimaryAction());
        }

        // 곡 정보 창(iTunes 자동 매칭 포함)을 닫았을 때 건강 검진 창이 열려 있으면 자동 재검사
        const songInfoOverlay = document.getElementById('song-info-overlay');
        if (songInfoOverlay && typeof MutationObserver !== 'undefined') {
            let wasOpen = !songInfoOverlay.classList.contains('hidden');
            const observer = new MutationObserver(() => {
                const isOpen = !songInfoOverlay.classList.contains('hidden');
                if (wasOpen && !isOpen && !overlay.classList.contains('hidden')) {
                    this._loadLibraryHealth();
                }
                wasOpen = isOpen;
            });
            observer.observe(songInfoOverlay, { attributes: true, attributeFilter: ['class'] });
        }
    },

    async _openLibraryHealth() {
        const overlay = document.getElementById('library-health-overlay');
        if (!overlay) return;
        overlay.classList.remove('hidden');
        await this._loadLibraryHealth();
    },

    async _loadLibraryHealth() {
        const content = document.getElementById('health-content');
        const totalBadge = document.getElementById('health-total-badge');
        const footer = document.getElementById('health-footer');
        if (content) {
            content.innerHTML = '<div class="health-loading">보관함을 정밀 검사하는 중...</div>';
        }
        if (totalBadge) totalBadge.textContent = '검사 중...';
        if (footer) footer.classList.add('hidden');

        try {
            const res = await fetch('/api/library/health');
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || '검사에 실패했습니다');
            }

            this._healthData = data;
            this._healthSelectedDupIds = new Set();
            (data.duplicate_groups || []).forEach(group => {
                (group.songs || []).forEach(s => {
                    if (!s.recommended_keep) {
                        this._healthSelectedDupIds.add(s.id);
                    }
                });
            });

            if (totalBadge) totalBadge.textContent = `총 ${data.total_songs || 0}곡 검사`;

            const dupCountEl = document.getElementById('health-count-duplicates');
            const dupSubEl = document.getElementById('health-sub-duplicates');
            const ghostCountEl = document.getElementById('health-count-ghosts');
            const incCountEl = document.getElementById('health-count-incomplete');

            if (dupCountEl) dupCountEl.textContent = `${data.duplicate_removable_count || 0}곡`;
            if (dupSubEl) {
                dupSubEl.textContent = data.duplicate_group_count
                    ? `${data.duplicate_group_count}개 중복 그룹`
                    : '중복 없음';
            }
            if (ghostCountEl) ghostCountEl.textContent = `${data.ghost_count || 0}곡`;
            if (incCountEl) incCountEl.textContent = `${data.incomplete_count || 0}곡`;

            // 현재 선택된 탭이 비어있고 다른 탭에 이슈가 있으면 자동으로 첫 이슈 탭으로 전환
            const counts = {
                duplicates: data.duplicate_removable_count || 0,
                ghosts: data.ghost_count || 0,
                incomplete: data.incomplete_count || 0,
            };
            if (counts[this._healthActiveTab] === 0) {
                const firstNonEmpty = ['duplicates', 'ghosts', 'incomplete'].find(k => counts[k] > 0);
                if (firstNonEmpty) {
                    this._healthActiveTab = firstNonEmpty;
                    document.querySelectorAll('#library-health-overlay .health-tab-card').forEach(b => {
                        b.classList.toggle('active', b.dataset.healthTab === firstNonEmpty);
                    });
                }
            }

            this._renderHealthTab();
        } catch (err) {
            console.error('보관함 건강 검진 오류:', err);
            if (content) {
                content.innerHTML = '';
                const errDiv = document.createElement('div');
                errDiv.className = 'health-empty-state';
                errDiv.textContent = err.message || '건강 검진 중 오류가 발생했습니다.';
                content.appendChild(errDiv);
            }
        }
    },

    _formatHealthSize(bytes) {
        if (!bytes) return '';
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    },

    _renderHealthEmpty(container, icon, title, sub) {
        const box = document.createElement('div');
        box.className = 'health-empty-state';

        const iconEl = document.createElement('div');
        iconEl.className = 'health-empty-icon';
        iconEl.textContent = icon;

        const titleEl = document.createElement('div');
        titleEl.textContent = title;

        const subEl = document.createElement('div');
        subEl.className = 'health-empty-sub';
        subEl.textContent = sub;

        box.appendChild(iconEl);
        box.appendChild(titleEl);
        box.appendChild(subEl);
        container.appendChild(box);
    },

    _updateHealthFooter() {
        const footer = document.getElementById('health-footer');
        const noteEl = document.getElementById('health-footer-note');
        const actionBtn = document.getElementById('btn-health-action');
        if (!footer || !noteEl || !actionBtn || !this._healthData) return;

        if (this._healthActiveTab === 'duplicates') {
            const totalGroups = (this._healthData.duplicate_groups || []).length;
            if (totalGroups === 0) {
                footer.classList.add('hidden');
                return;
            }
            const selCount = this._healthSelectedDupIds.size;
            noteEl.textContent = '실제 PC 파일은 삭제되지 않으며, 재스캔 시 제외되도록 보관함에서만 정리됩니다.';
            actionBtn.textContent = `선택한 중복곡 정리 (${selCount}곡)`;
            actionBtn.disabled = selCount === 0;
            footer.classList.remove('hidden');
        } else if (this._healthActiveTab === 'ghosts') {
            const ghostCount = (this._healthData.ghost_songs || []).length;
            if (ghostCount === 0) {
                footer.classList.add('hidden');
                return;
            }
            noteEl.textContent = '디스크에서 이미 이동·삭제되어 재생할 수 없는 항목만 DB에서 정리합니다.';
            actionBtn.textContent = `유령곡 ${ghostCount}곡 한 번에 정리`;
            actionBtn.disabled = false;
            footer.classList.remove('hidden');
        } else {
            footer.classList.add('hidden');
        }
    },

    _renderHealthTab() {
        const content = document.getElementById('health-content');
        if (!content || !this._healthData) return;
        content.innerHTML = '';

        if (this._healthActiveTab === 'duplicates') {
            const groups = this._healthData.duplicate_groups || [];
            if (groups.length === 0) {
                this._renderHealthEmpty(content, '✨', '중복된 곡이 없습니다!', '모든 곡이 중복 없이 깔끔하게 관리되고 있습니다.');
            } else {
                groups.forEach((group, gIdx) => {
                    const card = document.createElement('div');
                    card.className = 'health-group-card';

                    const header = document.createElement('div');
                    header.className = 'health-group-header';
                    const reasonSpan = document.createElement('span');
                    reasonSpan.textContent = `그룹 #${gIdx + 1} · ${group.reason || '중복 의심'}`;
                    const countSpan = document.createElement('span');
                    countSpan.textContent = `${group.songs.length}곡`;
                    header.appendChild(reasonSpan);
                    header.appendChild(countSpan);
                    card.appendChild(header);

                    group.songs.forEach(s => {
                        const row = document.createElement('label');
                        row.className = `health-row${s.recommended_keep ? ' is-keep' : ''}`;

                        const cb = document.createElement('input');
                        cb.type = 'checkbox';
                        cb.className = 'health-checkbox';
                        cb.checked = this._healthSelectedDupIds.has(s.id);
                        cb.addEventListener('change', () => {
                            if (cb.checked) this._healthSelectedDupIds.add(s.id);
                            else this._healthSelectedDupIds.delete(s.id);
                            this._updateHealthFooter();
                        });

                        const info = document.createElement('div');
                        info.className = 'health-row-info';

                        const titleLine = document.createElement('div');
                        titleLine.className = 'health-row-title-line';
                        const titleSpan = document.createElement('span');
                        titleSpan.className = 'health-row-title';
                        titleSpan.textContent = s.title || '알 수 없는 곡';
                        titleLine.appendChild(titleSpan);

                        const metaParts = [];
                        if (s.artist) metaParts.push(s.artist);
                        if (s.bitrate) metaParts.push(`${Math.round(s.bitrate / 1000)}kbps`);
                        const szText = this._formatHealthSize(s.file_size);
                        if (szText) metaParts.push(szText);
                        if (s.play_count > 0) metaParts.push(`재생 ${s.play_count}회`);
                        if (s.filename) metaParts.push(s.filename);

                        const metaSpan = document.createElement('div');
                        metaSpan.className = 'health-row-meta';
                        metaSpan.textContent = metaParts.join(' · ');

                        info.appendChild(titleLine);
                        info.appendChild(metaSpan);

                        const badges = document.createElement('div');
                        badges.className = 'health-badges';

                        if (s.file_format) {
                            const fmtBadge = document.createElement('span');
                            fmtBadge.className = 'health-badge health-badge-fmt';
                            fmtBadge.textContent = s.file_format;
                            badges.appendChild(fmtBadge);
                        }

                        const recBadge = document.createElement('span');
                        recBadge.className = s.recommended_keep
                            ? 'health-badge health-badge-keep'
                            : 'health-badge health-badge-dup';
                        recBadge.textContent = s.recommended_keep ? '유지 추천' : '정리 후보';
                        badges.appendChild(recBadge);

                        row.appendChild(cb);
                        row.appendChild(info);
                        row.appendChild(badges);
                        card.appendChild(row);
                    });

                    content.appendChild(card);
                });
            }
        } else if (this._healthActiveTab === 'ghosts') {
            const ghosts = this._healthData.ghost_songs || [];
            if (ghosts.length === 0) {
                this._renderHealthEmpty(content, '✨', '유령곡(깨진 파일)이 없습니다!', '보관함의 모든 음악 파일이 디스크에 정상 존재합니다.');
            } else {
                const card = document.createElement('div');
                card.className = 'health-group-card';
                ghosts.forEach(s => {
                    const row = document.createElement('div');
                    row.className = 'health-row';

                    const info = document.createElement('div');
                    info.className = 'health-row-info';

                    const titleSpan = document.createElement('span');
                    titleSpan.className = 'health-row-title';
                    titleSpan.textContent = s.title || '알 수 없는 곡';

                    const metaSpan = document.createElement('div');
                    metaSpan.className = 'health-row-meta';
                    metaSpan.textContent = [s.artist || '아티스트 없음', s.filename].filter(Boolean).join(' · ');

                    info.appendChild(titleSpan);
                    info.appendChild(metaSpan);

                    const badge = document.createElement('span');
                    badge.className = 'health-badge health-badge-missing';
                    badge.textContent = '파일 없음';

                    row.appendChild(info);
                    row.appendChild(badge);
                    card.appendChild(row);
                });
                content.appendChild(card);
            }
        } else {
            const incomplete = this._healthData.incomplete_songs || [];
            if (incomplete.length === 0) {
                this._renderHealthEmpty(content, '✨', '누락된 커버나 태그가 없습니다!', '모든 곡에 커버·아티스트·앨범 정보가 채워져 있습니다.');
            } else {
                const card = document.createElement('div');
                card.className = 'health-group-card';
                incomplete.forEach(s => {
                    const row = document.createElement('div');
                    row.className = 'health-row';

                    const info = document.createElement('div');
                    info.className = 'health-row-info';

                    const titleSpan = document.createElement('span');
                    titleSpan.className = 'health-row-title';
                    titleSpan.textContent = s.title || '알 수 없는 곡';

                    const metaSpan = document.createElement('div');
                    metaSpan.className = 'health-row-meta';
                    metaSpan.textContent = [s.artist || '아티스트 없음', s.album || '앨범 없음'].join(' · ');

                    info.appendChild(titleSpan);
                    info.appendChild(metaSpan);

                    const badges = document.createElement('div');
                    badges.className = 'health-badges';
                    (s.missing_fields || []).forEach(field => {
                        const b = document.createElement('span');
                        b.className = 'health-badge health-badge-missing';
                        b.textContent = `${field} 없음`;
                        badges.appendChild(b);
                    });

                    const editBtn = document.createElement('button');
                    editBtn.type = 'button';
                    editBtn.className = 'btn-secondary health-match-btn';
                    editBtn.textContent = '✨ 매칭·편집';
                    editBtn.addEventListener('click', async () => {
                        let fullSong = (Library.songs || []).find(item => item.id === s.id);
                        if (!fullSong) {
                            try {
                                const r = await fetch(`/api/songs/${s.id}`);
                                if (r.ok) fullSong = await r.json();
                            } catch (_) {}
                        }
                        if (fullSong && window.SongInfo) {
                            SongInfo.open(fullSong, Library.songs || [fullSong]);
                        } else {
                            this.showToast('곡 정보를 불러올 수 없습니다');
                        }
                    });

                    row.appendChild(info);
                    row.appendChild(badges);
                    row.appendChild(editBtn);
                    card.appendChild(row);
                });
                content.appendChild(card);
            }
        }

        this._updateHealthFooter();
    },

    async _handleHealthPrimaryAction() {
        if (!this._healthData) return;

        let mode = '';
        let songIds = [];
        let confirmMsg = '';

        if (this._healthActiveTab === 'duplicates') {
            mode = 'duplicate';
            songIds = Array.from(this._healthSelectedDupIds);
            if (!songIds.length) return;
            confirmMsg = `선택한 중복곡 ${songIds.length}곡을 보관함에서 정리할까요?\n(실제 PC 파일은 삭제되지 않으며, 재스캔 시 제외 목록에 등록됩니다.)`;
        } else if (this._healthActiveTab === 'ghosts') {
            mode = 'ghost';
            songIds = (this._healthData.ghost_songs || []).map(s => s.id);
            if (!songIds.length) return;
            confirmMsg = `디스크에서 사라진 유령곡 ${songIds.length}곡을 보관함에서 모두 정리할까요?`;
        } else {
            return;
        }

        if (!confirm(confirmMsg)) return;

        const actionBtn = document.getElementById('btn-health-action');
        if (actionBtn) {
            actionBtn.disabled = true;
            actionBtn.textContent = '정리 중...';
        }

        try {
            const res = await fetch('/api/library/cleanup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode, song_ids: songIds })
            });
            const result = await res.json();
            if (!res.ok || !result.success) {
                throw new Error(result.error || '정리에 실패했습니다');
            }

            this.showToast(`보관함에서 ${result.removed_count}곡을 깔끔하게 정리했습니다 ✨`);
            await Promise.all([
                Library.loadSongs(),
                Library.loadAlbums(),
                Library.loadArtists(),
            ]);
            await this._loadLibraryHealth();
        } catch (err) {
            console.error('보관함 정리 오류:', err);
            this.showToast(err.message || '정리 중 오류가 발생했습니다');
            this._updateHealthFooter();
        }
    },

    // ─── 화면 및 테마 설정 ───

    _bindAppearanceSettings() {
        const themeGrid = document.getElementById('theme-mode-grid');
        const accentRow = document.getElementById('accent-swatch-row');

        const syncActive = () => {
            if (themeGrid) {
                themeGrid.querySelectorAll('.theme-mode-card').forEach(btn => {
                    btn.classList.toggle('active', btn.dataset.themeOption === ColorTheme.theme);
                });
            }
            if (accentRow) {
                accentRow.querySelectorAll('.accent-swatch-btn').forEach(btn => {
                    btn.classList.toggle('active', btn.dataset.accentOption === ColorTheme.accentMode);
                });
            }
        };

        syncActive();

        const themeLabels = {
            dark: '다크 모드',
            oled: 'OLED 블랙 모드',
            light: '라이트 모드',
        };
        const accentLabels = {
            auto: '자동 (커버 연동)',
            coral: '코랄 레드',
            blue: '오션 블루',
            emerald: '에메랄드',
            purple: '로열 퍼플',
            amber: '앰버 골드',
        };

        if (themeGrid) {
            themeGrid.querySelectorAll('.theme-mode-card').forEach(btn => {
                btn.addEventListener('click', () => {
                    const nextTheme = btn.dataset.themeOption;
                    if (!nextTheme) return;
                    ColorTheme.setTheme(nextTheme);
                    syncActive();
                    this.showToast(`🎨 ${themeLabels[nextTheme] || nextTheme}로 전환했습니다`);
                });
            });
        }

        if (accentRow) {
            accentRow.querySelectorAll('.accent-swatch-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const nextAccent = btn.dataset.accentOption;
                    if (!nextAccent) return;
                    ColorTheme.setAccentMode(nextAccent);
                    syncActive();
                    this.showToast(`✨ 포인트 컬러: ${accentLabels[nextAccent] || nextAccent}`);
                });
            });
        }
    },

    // ─── 실시간 폴더 자동 감시 (Auto-Watch) ───

    _lastWatcherRevision: null,
    _watcherPollTimer: null,

    _bindAutoWatcher() {
        const toggle = document.getElementById('auto-watch-toggle');
        if (toggle) {
            toggle.addEventListener('change', async () => {
                const desired = toggle.checked;
                try {
                    const res = await fetch('/api/settings/auto-watch', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ enabled: desired })
                    });
                    const data = await res.json();
                    if (!res.ok) {
                        toggle.checked = !desired;
                        this.showToast(data.error || '자동 감시 설정을 변경할 수 없습니다');
                        return;
                    }
                    this.showToast(
                        data.enabled
                            ? '👀 실시간 폴더 자동 감시를 켰습니다'
                            : '실시간 폴더 자동 감시를 껐습니다'
                    );
                    await this._pollWatcherStatus(true);
                } catch (err) {
                    toggle.checked = !desired;
                    console.error('자동 감시 설정 오류:', err);
                    this.showToast('설정 저장 중 오류가 발생했습니다');
                }
            });
        }

        // 초기 상태 동기화 + 6초 간격 경량 폴링 (탭이 보일 때만 동작)
        this._pollWatcherStatus(true);
        if (this._watcherPollTimer) clearInterval(this._watcherPollTimer);
        this._watcherPollTimer = setInterval(() => {
            if (document.visibilityState === 'visible') {
                this._pollWatcherStatus(false);
            }
        }, 6000);

        // 파일 탐색기에서 곡을 복사하고 앱 창으로 돌아왔을 때 즉시 확인
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                this._pollWatcherStatus(false);
            }
        });
    },

    _updateAutoWatchBadge(status) {
        const toggle = document.getElementById('auto-watch-toggle');
        const badge = document.getElementById('auto-watch-status-badge');
        if (toggle) {
            toggle.checked = !!status.enabled;
            toggle.disabled = status.is_local === false;
            toggle.title = status.is_local === false ? 'PC(localhost)에서만 변경할 수 있습니다' : '';
        }
        if (badge) {
            if (status.enabled) {
                badge.classList.add('is-active');
                const cnt = Number(status.watched_folders || 0);
                badge.textContent = cnt > 0 ? `● 감시 중 · ${cnt}개 폴더` : '● 감시 중';
            } else {
                badge.classList.remove('is-active');
                badge.textContent = '꺼짐';
            }
        }
    },

    async _pollWatcherStatus(isInitial = false) {
        try {
            const res = await fetch('/api/watcher/status');
            if (!res.ok) return;
            const status = await res.json();
            this._updateAutoWatchBadge(status);

            const rev = Number(status.revision || 0);
            if (this._lastWatcherRevision === null || isInitial) {
                this._lastWatcherRevision = rev;
                return;
            }

            if (rev > this._lastWatcherRevision) {
                this._lastWatcherRevision = rev;

                // 보관함 데이터 즉시 동기화
                await Promise.all([
                    Library.loadSongs(),
                    Library.loadAlbums(),
                    Library.loadArtists(),
                ]);
                if ((Library.songs || []).length > 0) {
                    document.getElementById('welcome-screen')?.classList.add('hidden');
                }
                this.refreshCurrentView();

                // 건강 검진 창이 열려 있으면 함께 갱신
                const healthOverlay = document.getElementById('library-health-overlay');
                if (healthOverlay && !healthOverlay.classList.contains('hidden')) {
                    this._loadLibraryHealth();
                }

                // 변경 요약 토스트 표시
                const ev = status.last_event || {};
                const addedCnt = Number(ev.added_count || 0);
                const removedCnt = Number(ev.removed_count || 0);
                if (addedCnt > 0 && removedCnt > 0) {
                    this.showToast(`📂 폴더 자동 동기화: +${addedCnt}곡 추가, -${removedCnt}곡 정리`);
                } else if (addedCnt > 0) {
                    const preview = Array.isArray(ev.added) && ev.added.length
                        ? ` (${ev.added.slice(0, 2).join(', ')}${addedCnt > 2 ? ' 외' : ''})`
                        : '';
                    this.showToast(`📂 새 곡 ${addedCnt}곡이 보관함에 자동 추가되었습니다${preview}`);
                } else if (removedCnt > 0) {
                    this.showToast(`📂 삭제된 파일 ${removedCnt}곡이 보관함에서 자동 정리되었습니다`);
                }
            }
        } catch (_) {
            // 서버 일시 중단·오프라인 시 조용히 무시
        }
    },

    // ─── 클라이언트 생존 신호 & 창 닫힘 시 자동 종료 설정 ───

    _clientId: null,
    _heartbeatTimer: null,

    _bindClientHeartbeat() {
        this._clientId = `mp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

        const sendHeartbeat = () => {
            fetch('/api/client/heartbeat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ client_id: this._clientId }),
                keepalive: true,
            }).catch(() => {});
        };

        const sendBye = () => {
            const payload = JSON.stringify({ client_id: this._clientId });
            if (navigator.sendBeacon) {
                try {
                    const blob = new Blob([payload], { type: 'application/json' });
                    navigator.sendBeacon('/api/client/bye', blob);
                    return;
                } catch (_) {}
            }
            fetch('/api/client/bye', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: payload,
                keepalive: true,
            }).catch(() => {});
        };

        // 즉시 1회 + 10초 간격 생존 신호 전송
        sendHeartbeat();
        if (this._heartbeatTimer) clearInterval(this._heartbeatTimer);
        this._heartbeatTimer = setInterval(sendHeartbeat, 10000);

        // 탭 복귀 시 즉시 갱신, 탭/창 닫힘 시 sendBeacon으로 해제 신호 전송
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') sendHeartbeat();
        });
        window.addEventListener('pagehide', sendBye);

        // 설정 모달의 '창 모두 닫으면 자동 종료' 스위치 동기화
        const toggle = document.getElementById('auto-shutdown-toggle');
        if (toggle) {
            fetch('/api/settings/auto-shutdown')
                .then(r => (r.ok ? r.json() : null))
                .then(st => {
                    if (!st) return;
                    toggle.checked = !!st.enabled;
                    toggle.disabled = st.is_local === false;
                    toggle.title = st.is_local === false ? 'PC(localhost)에서만 변경할 수 있습니다' : '';
                })
                .catch(() => {});

            toggle.addEventListener('change', async () => {
                const desired = toggle.checked;
                try {
                    const res = await fetch('/api/settings/auto-shutdown', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ enabled: desired }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                        toggle.checked = !desired;
                        this.showToast(data.error || '자동 종료 설정을 변경할 수 없습니다');
                        return;
                    }
                    this.showToast(
                        data.enabled
                            ? '창을 모두 닫으면 10초 뒤 자동 종료됩니다'
                            : '창을 닫아도 트레이에서 백그라운드 상주합니다'
                    );
                } catch (_) {
                    toggle.checked = !desired;
                    this.showToast('설정 저장 중 오류가 발생했습니다');
                }
            });
        }
    },

    // ─── 다국어(Language) 설정 ───

    _bindLanguageSettings() {
        const select = document.getElementById('language-select');
        if (!select || typeof I18n === 'undefined') return;

        select.value = I18n.setting || 'auto';

        select.addEventListener('change', async () => {
            await I18n.setLanguage(select.value);
            this.refreshCurrentView();
            this.showToast(t('common.langChanged'));
        });

        window.addEventListener('mondplay:langchange', () => {
            if (select.value !== I18n.setting) {
                select.value = I18n.setting;
            }
            if (this._lastUpdateCheck) {
                this._renderUpdateInfo(this._lastUpdateCheck);
            }
        });
    },

    // ─── 인앱 소프트웨어 자동 업데이트 ───

    _lastUpdateCheck: null,
    _updatePollTimer: null,
    _updateNotifiedVersion: null,

    _bindSoftwareUpdate() {
        const verPill = document.getElementById('update-current-version');
        const btnCheck = document.getElementById('btn-check-update');
        const btnInstall = document.getElementById('btn-install-update');
        const autoToggle = document.getElementById('auto-update-toggle');
        if (!verPill || !btnCheck) return;

        // 초기 버전 및 자동 확인 설정 조회
        fetch('/api/update/status')
            .then(r => (r.ok ? r.json() : null))
            .then(st => {
                if (!st) return;
                if (st.current_version) {
                    verPill.textContent = `v${st.current_version}`;
                }
                if (autoToggle) {
                    autoToggle.checked = st.auto_check !== false;
                    autoToggle.disabled = st.is_local === false;
                }
                if (st.last_check) {
                    this._lastUpdateCheck = st.last_check;
                    this._renderUpdateInfo(st.last_check);
                }
                if (st.install && ['downloading', 'verifying', 'launching_installer'].includes(st.install.status)) {
                    this._renderUpdateInstallState(st.install);
                    this._startUpdatePolling();
                } else if (st.auto_check !== false) {
                    // 시작 시 1회 백그라운드 체크 (초기 로딩 방해 방지)
                    setTimeout(() => this._checkForUpdates(false, true), 2500);
                }
            })
            .catch(() => {});

        btnCheck.addEventListener('click', () => {
            this._checkForUpdates(true, false);
        });

        if (btnInstall) {
            btnInstall.addEventListener('click', () => this._startUpdateInstall());
        }

        if (autoToggle) {
            autoToggle.addEventListener('change', async () => {
                const desired = autoToggle.checked;
                try {
                    const res = await fetch('/api/settings/auto-update', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ enabled: desired }),
                    });
                    if (!res.ok) {
                        autoToggle.checked = !desired;
                        return;
                    }
                    this.showToast(desired ? t('update.toastAutoCheckOn') : t('update.toastAutoCheckOff'));
                } catch (_) {
                    autoToggle.checked = !desired;
                }
            });
        }
    },

    async _checkForUpdates(force = true, silent = false) {
        const btnCheck = document.getElementById('btn-check-update');
        const statusEl = document.getElementById('update-status-text');
        if (!btnCheck || !statusEl) return;

        if (!silent) {
            btnCheck.disabled = true;
            btnCheck.textContent = t('update.btnChecking');
            statusEl.className = 'update-status-text';
            statusEl.textContent = t('update.btnChecking');
        }

        try {
            const res = await fetch(`/api/update/check?force=${force ? '1' : '0'}`);
            const data = await res.json();
            this._lastUpdateCheck = data;
            this._renderUpdateInfo(data);

            if (silent && data.ok && data.update_available && this._updateNotifiedVersion !== data.latest_version) {
                this._updateNotifiedVersion = data.latest_version;
                this.showToast(t('update.toastAvailable', { version: data.latest_version }), 5000);
            }
        } catch (_) {
            if (!silent) {
                statusEl.className = 'update-status-text is-error';
                statusEl.textContent = t('update.statusError');
            }
        } finally {
            if (!silent) {
                btnCheck.disabled = false;
                btnCheck.textContent = t('update.btnCheck');
            }
        }
    },

    _renderUpdateInfo(data) {
        if (!data) return;
        const verPill = document.getElementById('update-current-version');
        const newBadge = document.getElementById('update-new-badge');
        const statusEl = document.getElementById('update-status-text');
        const releaseBox = document.getElementById('update-release-box');
        const notesEl = document.getElementById('update-release-notes');
        const btnInstall = document.getElementById('btn-install-update');
        const btnOpenRelease = document.getElementById('btn-open-release');
        const dotEl = document.getElementById('settings-update-dot');

        if (verPill && data.current_version) {
            verPill.textContent = `v${data.current_version}`;
        }
        if (btnOpenRelease && data.release_url) {
            btnOpenRelease.href = data.release_url;
        }

        if (!data.ok) {
            if (newBadge) newBadge.classList.add('hidden');
            if (dotEl) dotEl.classList.add('hidden');
            if (releaseBox) releaseBox.classList.add('hidden');
            if (statusEl) {
                statusEl.className = 'update-status-text is-error';
                statusEl.textContent = data.error_code === 'rate_limit'
                    ? t('update.statusRateLimit')
                    : t('update.statusError');
            }
            return;
        }

        if (!data.update_available) {
            if (newBadge) newBadge.classList.add('hidden');
            if (dotEl) dotEl.classList.add('hidden');
            if (releaseBox) releaseBox.classList.add('hidden');
            if (statusEl) {
                statusEl.className = 'update-status-text';
                statusEl.textContent = t('update.statusLatest', { version: data.current_version });
            }
            return;
        }

        // 새 버전 감지!
        if (newBadge) newBadge.classList.remove('hidden');
        if (dotEl) dotEl.classList.remove('hidden');
        if (releaseBox) releaseBox.classList.remove('hidden');

        const runtime = data.runtime || {};
        const canDirect = !!(runtime.can_auto_install && data.has_checksum && data.asset_url && data.is_local !== false);

        if (statusEl) {
            statusEl.className = 'update-status-text is-available';
            const headline = t('update.statusAvailable', { version: data.latest_version });
            statusEl.textContent = runtime.mode === 'source'
                ? `${headline} — ${t('update.statusSourceHint')}`
                : headline;
        }

        if (notesEl) {
            const notes = (data.release_notes || '').trim();
            if (notes) {
                notesEl.textContent = notes;
                notesEl.classList.remove('hidden');
            } else {
                notesEl.classList.add('hidden');
            }
        }

        if (btnInstall) {
            if (canDirect) {
                btnInstall.classList.remove('hidden');
                btnInstall.textContent = runtime.mode === 'macos_app'
                    ? t('update.btnDownloadMac')
                    : t('update.btnInstall');
            } else {
                btnInstall.classList.add('hidden');
            }
        }
    },

    async _startUpdateInstall() {
        const btnInstall = document.getElementById('btn-install-update');
        const btnCheck = document.getElementById('btn-check-update');
        const statusEl = document.getElementById('update-status-text');
        if (btnInstall) btnInstall.disabled = true;
        if (btnCheck) btnCheck.disabled = true;

        try {
            const res = await fetch('/api/update/install', { method: 'POST' });
            const payload = await res.json();
            if (!res.ok || !payload.ok) {
                if (statusEl) {
                    statusEl.className = 'update-status-text is-error';
                    statusEl.textContent = (payload.data && payload.data.message) || t('update.statusError');
                }
                if (btnInstall) btnInstall.disabled = false;
                if (btnCheck) btnCheck.disabled = false;
                return;
            }
            this._startUpdatePolling();
        } catch (_) {
            if (statusEl) {
                statusEl.className = 'update-status-text is-error';
                statusEl.textContent = t('update.statusError');
            }
            if (btnInstall) btnInstall.disabled = false;
            if (btnCheck) btnCheck.disabled = false;
        }
    },

    _startUpdatePolling() {
        if (this._updatePollTimer) clearInterval(this._updatePollTimer);
        this._updatePollTimer = setInterval(async () => {
            try {
                const res = await fetch('/api/update/status');
                if (!res.ok) return;
                const st = await res.json();
                const inst = st.install || {};
                this._renderUpdateInstallState(inst);
                if (['launching_installer', 'downloaded_manual', 'error', 'idle'].includes(inst.status)) {
                    clearInterval(this._updatePollTimer);
                    this._updatePollTimer = null;
                }
            } catch (_) {
                // 인스톨러가 앱을 종료한 직후 fetch 실패는 정상 흐름
                clearInterval(this._updatePollTimer);
                this._updatePollTimer = null;
            }
        }, 400);
    },

    _renderUpdateInstallState(inst) {
        const wrap = document.getElementById('update-progress-wrap');
        const label = document.getElementById('update-progress-label');
        const pct = document.getElementById('update-progress-pct');
        const fill = document.getElementById('update-progress-fill');
        const statusEl = document.getElementById('update-status-text');
        const btnInstall = document.getElementById('btn-install-update');
        const btnCheck = document.getElementById('btn-check-update');

        if (!wrap || !inst) return;
        const p = Math.max(0, Math.min(100, Number(inst.percent) || 0));

        if (inst.status === 'downloading') {
            wrap.classList.remove('hidden');
            if (fill) fill.style.width = `${p}%`;
            if (pct) pct.textContent = `${p}%`;
            if (label) label.textContent = t('update.statusDownloading', { version: inst.target_version || '', percent: p });
        } else if (inst.status === 'verifying') {
            wrap.classList.remove('hidden');
            if (fill) fill.style.width = '100%';
            if (pct) pct.textContent = '100%';
            if (label) label.textContent = t('update.statusVerifying');
        } else if (inst.status === 'launching_installer') {
            wrap.classList.remove('hidden');
            if (fill) fill.style.width = '100%';
            if (pct) pct.textContent = '100%';
            if (label) label.textContent = t('update.statusLaunching');
            if (statusEl) {
                statusEl.className = 'update-status-text is-available';
                statusEl.textContent = t('update.statusLaunching');
            }
        } else if (inst.status === 'downloaded_manual') {
            wrap.classList.remove('hidden');
            if (fill) fill.style.width = '100%';
            if (pct) pct.textContent = '100%';
            if (label) label.textContent = t('update.statusDownloadedMac');
            if (statusEl) {
                statusEl.className = 'update-status-text is-available';
                statusEl.textContent = t('update.statusDownloadedMac');
            }
            if (btnInstall) btnInstall.disabled = false;
            if (btnCheck) btnCheck.disabled = false;
        } else if (inst.status === 'error') {
            wrap.classList.add('hidden');
            if (statusEl) {
                statusEl.className = 'update-status-text is-error';
                statusEl.textContent = inst.message || t('update.statusError');
            }
            if (btnInstall) btnInstall.disabled = false;
            if (btnCheck) btnCheck.disabled = false;
        }
    },

    _openUploadModal(triggerPickerImmediately = false) {
        const overlay = document.getElementById('upload-music-overlay');
        if (!overlay) return;
        overlay.classList.remove('hidden');
        this._renderUploadFileList();
        if (triggerPickerImmediately && this._pendingUploadFiles.length === 0) {
            document.getElementById('music-upload-input')?.click();
        }
    },

    _closeUploadModal() {
        if (this._isUploadingMusic) {
            this.showToast('업로드가 진행 중입니다. 잠시만 기다려주세요.');
            return;
        }
        document.getElementById('upload-music-overlay')?.classList.add('hidden');
    },

    _formatUploadBytes(bytes) {
        if (!bytes || bytes < 1024) return `${bytes || 0} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    },

    _addPendingUploadFiles(fileList) {
        const allowedExts = new Set(['.mp3', '.flac', '.m4a', '.aac', '.wav', '.ogg']);
        const files = Array.from(fileList || []);
        let added = 0;
        let rejected = 0;

        for (const file of files) {
            const dotIdx = file.name.lastIndexOf('.');
            const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : '';
            if (!allowedExts.has(ext)) {
                rejected += 1;
                continue;
            }
            const dup = this._pendingUploadFiles.some(
                f => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified
            );
            if (!dup) {
                this._pendingUploadFiles.push(file);
                added += 1;
            }
        }

        if (rejected > 0) {
            this.showToast(`지원하지 않는 파일 ${rejected}개는 제외되었습니다 (MP3·FLAC·M4A·WAV·OGG 지원)`);
        } else if (added > 0) {
            this.showToast(`${added}곡이 첨부 대기 목록에 추가되었습니다`);
        }
        this._renderUploadFileList();
    },

    _renderUploadFileList() {
        const listEl = document.getElementById('upload-file-list');
        const summaryEl = document.getElementById('upload-file-summary');
        const clearBtn = document.getElementById('btn-clear-upload-files');
        const confirmBtn = document.getElementById('btn-confirm-upload-music');
        if (!listEl || !summaryEl || !confirmBtn) return;

        listEl.replaceChildren();
        const files = this._pendingUploadFiles || [];
        const totalBytes = files.reduce((acc, f) => acc + (f.size || 0), 0);

        if (files.length === 0) {
            summaryEl.textContent = '첨부된 파일 없음';
            clearBtn?.classList.add('hidden');
            confirmBtn.disabled = true;
            confirmBtn.textContent = '보관함에 추가';
            return;
        }

        summaryEl.textContent = `첨부 대기: ${files.length}곡 (${this._formatUploadBytes(totalBytes)})`;
        clearBtn?.classList.remove('hidden');
        confirmBtn.disabled = this._isUploadingMusic;
        confirmBtn.textContent = `보관함에 추가 (${files.length}곡)`;

        files.forEach((file, idx) => {
            const chip = document.createElement('div');
            chip.className = 'upload-file-chip';

            const dotIdx = file.name.lastIndexOf('.');
            const extLabel = dotIdx >= 0 ? file.name.slice(dotIdx + 1).toUpperCase() : 'AUDIO';

            const badge = document.createElement('span');
            badge.className = 'upload-file-ext';
            badge.textContent = extLabel;

            const nameSpan = document.createElement('span');
            nameSpan.className = 'upload-file-name';
            nameSpan.textContent = file.name;
            nameSpan.title = file.name;

            const sizeSpan = document.createElement('span');
            sizeSpan.className = 'upload-file-size';
            sizeSpan.textContent = this._formatUploadBytes(file.size);

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.className = 'upload-file-remove';
            removeBtn.title = '목록에서 제거';
            removeBtn.textContent = '×';
            removeBtn.disabled = this._isUploadingMusic;
            removeBtn.addEventListener('click', () => {
                if (this._isUploadingMusic) return;
                this._pendingUploadFiles.splice(idx, 1);
                this._renderUploadFileList();
            });

            chip.append(badge, nameSpan, sizeSpan, removeBtn);
            listEl.appendChild(chip);
        });
    },

    async _submitUploadFiles() {
        if (this._isUploadingMusic || !this._pendingUploadFiles.length) return;

        const progressBox = document.getElementById('upload-progress-box');
        const progressLabel = document.getElementById('upload-progress-label');
        const progressPct = document.getElementById('upload-progress-pct');
        const progressFill = document.getElementById('upload-progress-fill');
        const confirmBtn = document.getElementById('btn-confirm-upload-music');
        const addMoreBtn = document.getElementById('btn-add-more-music');
        const cancelBtn = document.getElementById('btn-cancel-upload-modal');

        this._isUploadingMusic = true;
        if (confirmBtn) confirmBtn.disabled = true;
        if (addMoreBtn) addMoreBtn.disabled = true;
        if (cancelBtn) cancelBtn.disabled = true;
        progressBox?.classList.remove('hidden');
        if (progressLabel) progressLabel.textContent = `파일 전송 중 (${this._pendingUploadFiles.length}곡)...`;
        if (progressPct) progressPct.textContent = '0%';
        if (progressFill) progressFill.style.width = '0%';
        this._renderUploadFileList();

        const formData = new FormData();
        for (const file of this._pendingUploadFiles) {
            formData.append('files', file, file.name);
        }

        try {
            const data = await new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open('POST', '/api/upload-songs');
                xhr.upload.onprogress = (evt) => {
                    if (!evt.lengthComputable) return;
                    const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
                    if (progressPct) progressPct.textContent = `${pct}%`;
                    if (progressFill) progressFill.style.width = `${pct}%`;
                    if (pct >= 99 && progressLabel) {
                        progressLabel.textContent = '메타데이터 및 앨범 커버 추출 중...';
                    }
                };
                xhr.onload = () => {
                    try {
                        const parsed = JSON.parse(xhr.responseText || '{}');
                        if (xhr.status >= 200 && xhr.status < 300) resolve(parsed);
                        else reject(new Error(parsed.error || `업로드 실패 (${xhr.status})`));
                    } catch (_) {
                        reject(new Error(`서버 응답 파싱 실패 (${xhr.status})`));
                    }
                };
                xhr.onerror = () => reject(new Error('네트워크 오류가 발생했습니다'));
                xhr.send(formData);
            });

            if (progressPct) progressPct.textContent = '100%';
            if (progressFill) progressFill.style.width = '100%';

            // 보관함 즉시 새로고침
            await Promise.all([
                Library.loadSongs(),
                Library.loadAlbums(),
                Library.loadArtists(),
                Playlist.loadPlaylists()
            ]);

            document.getElementById('welcome-screen')?.classList.add('hidden');
            this._pendingUploadFiles = [];
            this._isUploadingMusic = false;
            this._renderUploadFileList();
            document.getElementById('upload-music-overlay')?.classList.add('hidden');

            // 노래 뷰로 이동해 방금 넣은 곡을 바로 확인
            this.navigate('songs');
            document.querySelectorAll('.nav-item, .mob-nav-item, .playlist-nav-item').forEach(n => n.classList.remove('active'));
            document.querySelectorAll('.nav-item[data-view="songs"], .mob-nav-item[data-view="songs"]').forEach(n => n.classList.add('active'));

            const addedMsg = data.added_count > 0 ? `${data.added_count}곡 추가` : '';
            const updatedMsg = data.updated_count > 0 ? `${data.updated_count}곡 갱신` : '';
            const summary = [addedMsg, updatedMsg].filter(Boolean).join(', ') || `${data.total_processed || 0}곡 처리`;
            const errNote = data.errors?.length ? ` (제외 ${data.errors.length}건)` : '';
            this.showToast(`🎵 보관함에 ${summary} 완료!${errNote}`, 3800);
        } catch (err) {
            console.error('음악 첨부 업로드 오류:', err);
            this.showToast(err.message || '음악 파일 첨부 중 오류가 발생했습니다', 4000);
        } finally {
            this._isUploadingMusic = false;
            if (addMoreBtn) addMoreBtn.disabled = false;
            if (cancelBtn) cancelBtn.disabled = false;
            progressBox?.classList.add('hidden');
            this._renderUploadFileList();
        }
    },

    // ─── 토스트 알림 ───

    showToast(message, duration = 3000) {
        let toast = document.querySelector('.toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'toast';
            document.body.appendChild(toast);
        }

        toast.textContent = message;
        clearTimeout(this.toastTimer);

        // 표시
        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        // 숨기기
        this.toastTimer = setTimeout(() => {
            toast.classList.remove('show');
        }, duration);
    },

    // ─── 웹 디렉토리 탐색기 (Directory Browser) 로직 ───
    _openDirBrowser() {
        const modal = document.getElementById('dir-browser-modal');
        modal.classList.remove('hidden');
        
        if (!this._dirBrowserBound) {
            document.getElementById('btn-close-dir-browser').addEventListener('click', () => this._closeDirBrowser());
            document.getElementById('btn-cancel-dir').addEventListener('click', () => this._closeDirBrowser());
            document.getElementById('btn-select-dir').addEventListener('click', () => {
                const currentPath = document.getElementById('dir-current-path').textContent;
                document.getElementById('folder-path-input').value = currentPath;
                this._closeDirBrowser();
            });
            this._dirBrowserBound = true;
        }
        
        this._loadDirList('');
    },

    _closeDirBrowser() {
        document.getElementById('dir-browser-modal').classList.add('hidden');
    },

    async _loadDirList(path) {
        const container = document.getElementById('dir-list-container');
        const pathEl = document.getElementById('dir-current-path');
        container.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-sec); font-size: 13px;">로딩 중...</div>';
        
        try {
            const url = path ? `/api/tools/directories?path=${encodeURIComponent(path)}` : '/api/tools/directories';
            const res = await fetch(url);
            const data = await res.json();
            
            if (data.error) {
                container.innerHTML = '';
                const errEl = document.createElement('div');
                errEl.style.cssText = 'padding: 20px; text-align: center; color: var(--error); font-size: 13px;';
                errEl.textContent = data.error;
                container.appendChild(errEl);
                return;
            }
            
            pathEl.textContent = data.current_path;
            pathEl.title = data.current_path;
            
            if (data.directories.length === 0) {
                container.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-sec); font-size: 13px;">하위 폴더가 없습니다.</div>';
                return;
            }
            
            container.innerHTML = '';
            data.directories.forEach(dir => {
                const el = document.createElement('div');
                el.className = 'dir-item';
                
                let icon = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;
                if (dir.name === '..') {
                    icon = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>`;
                }
                el.innerHTML = icon;
                const nameSpan = document.createElement('span');
                nameSpan.textContent = dir.name === '..' ? '상위 폴더로 이동' : (dir.name || '');
                el.appendChild(nameSpan);
                
                el.addEventListener('click', () => {
                    this._loadDirList(dir.path);
                });
                container.appendChild(el);
            });
        } catch (e) {
            console.error("디렉토리 로드 오류:", e);
            container.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--error); font-size: 13px;">경로를 불러올 수 없습니다.</div>';
        }
    }
};

// ─── 앱 시작 ───
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
