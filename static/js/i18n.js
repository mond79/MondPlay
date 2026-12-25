/**
 * Mond Play — 경량 다국어(i18n) 엔진
 * 지원 언어: 한국어(ko), English(en), 日本語(ja), 简体中文(zh-CN), 자동 감지(auto)
 */

const I18n = {
    STORAGE_KEY: 'mondplay_lang',
    SUPPORTED: ['ko', 'en', 'ja', 'zh-CN'],
    setting: 'auto',   // 'auto' | 'ko' | 'en' | 'ja' | 'zh-CN'
    lang: 'ko',        // 실제 적용된 언어 코드
    dict: {},
    _cache: {},
    _ready: false,

    detectBrowserLang() {
        const candidates = Array.isArray(navigator.languages) && navigator.languages.length
            ? navigator.languages
            : [navigator.language || 'ko'];
        for (const raw of candidates) {
            const code = String(raw || '').toLowerCase();
            if (code.startsWith('ko')) return 'ko';
            if (code.startsWith('ja')) return 'ja';
            if (code.startsWith('zh')) return 'zh-CN';
            if (code.startsWith('en')) return 'en';
        }
        return 'en';
    },

    resolveLang(setting) {
        if (setting && this.SUPPORTED.includes(setting)) return setting;
        return this.detectBrowserLang();
    },

    async _loadDict(lang) {
        if (this._cache[lang]) return this._cache[lang];
        try {
            const res = await fetch(`/static/i18n/${encodeURIComponent(lang)}.json?v=2`, { cache: 'no-cache' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            this._cache[lang] = data;
            return data;
        } catch (e) {
            console.warn(`[I18n] 사전 로드 실패 (${lang}):`, e);
            if (lang !== 'ko') return this._loadDict('ko');
            return {};
        }
    },

    async init() {
        let saved = 'auto';
        try {
            saved = localStorage.getItem(this.STORAGE_KEY) || 'auto';
        } catch (e) {}

        // PC 로컬에서 서버에 저장된 언어 설정이 있고 브라우저에 명시 설정이 없다면 동기화
        if (saved === 'auto') {
            try {
                const res = await fetch('/api/settings/language');
                if (res.ok) {
                    const data = await res.json();
                    if (data && data.language && (data.language === 'auto' || this.SUPPORTED.includes(data.language))) {
                        saved = data.language;
                    }
                }
            } catch (e) {}
        }

        if (saved !== 'auto' && !this.SUPPORTED.includes(saved)) {
            saved = 'auto';
        }
        this.setting = saved;
        this.lang = this.resolveLang(saved);
        this.dict = await this._loadDict(this.lang);
        if (this.lang !== 'ko' && !this._cache['ko']) {
            // 누락 키 폴백용 한국어 사전도 백그라운드 보관
            this._loadDict('ko');
        }
        this._ready = true;
        document.documentElement.lang = this.lang;
        this.applyDOM();
        return this.lang;
    },

    async setLanguage(setting) {
        const normalized = (setting === 'auto' || this.SUPPORTED.includes(setting)) ? setting : 'auto';
        this.setting = normalized;
        try {
            localStorage.setItem(this.STORAGE_KEY, normalized);
        } catch (e) {}

        const resolved = this.resolveLang(normalized);
        this.lang = resolved;
        this.dict = await this._loadDict(resolved);
        document.documentElement.lang = resolved;
        this.applyDOM();

        // 서버(시스템 트레이 메뉴) 동기화
        try {
            fetch('/api/settings/language', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ language: normalized }),
            });
        } catch (e) {}

        window.dispatchEvent(new CustomEvent('mondplay:langchange', {
            detail: { setting: normalized, lang: resolved },
        }));
        return resolved;
    },

    t(key, vars, fallback) {
        let text = this.dict[key];
        if (text === undefined && this._cache['ko']) {
            text = this._cache['ko'][key];
        }
        if (text === undefined) {
            text = fallback !== undefined ? fallback : key;
        }
        if (vars && typeof vars === 'object') {
            text = String(text).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
        }
        return text;
    },

    applyDOM(root = document) {
        if (!root || !root.querySelectorAll) return;

        root.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (!key) return;
            const val = this.t(key, null, null);
            if (val !== null && val !== key) {
                el.textContent = val;
            }
        });

        root.querySelectorAll('[data-i18n-html]').forEach(el => {
            const key = el.getAttribute('data-i18n-html');
            if (!key) return;
            const val = this.t(key, null, null);
            if (val !== null && val !== key) {
                el.innerHTML = val;
            }
        });

        root.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            const key = el.getAttribute('data-i18n-placeholder');
            if (!key) return;
            const val = this.t(key, null, null);
            if (val !== null && val !== key) {
                el.setAttribute('placeholder', val);
            }
        });

        root.querySelectorAll('[data-i18n-title]').forEach(el => {
            const key = el.getAttribute('data-i18n-title');
            if (!key) return;
            const val = this.t(key, null, null);
            if (val !== null && val !== key) {
                el.setAttribute('title', val);
            }
        });

        root.querySelectorAll('[data-i18n-aria]').forEach(el => {
            const key = el.getAttribute('data-i18n-aria');
            if (!key) return;
            const val = this.t(key, null, null);
            if (val !== null && val !== key) {
                el.setAttribute('aria-label', val);
            }
        });

        // 재생 중인 곡이 없을 때만 플레이어·시네마틱 빈 상태 문구 갱신 (재생 중인 곡 제목 보호)
        const currentSong = window.Player
            ? (typeof window.Player.currentSong === 'function' ? window.Player.currentSong() : window.Player.currentSong)
            : null;
        const hasSong = !!(currentSong || (document.getElementById('player-artist') && document.getElementById('player-artist').textContent.trim()));
        if (!hasSong) {
            const pTitle = document.getElementById('player-title');
            if (pTitle) pTitle.textContent = this.t('player.noSong');
            const cTitle = document.getElementById('cinema-title');
            if (cTitle) cTitle.textContent = this.t('player.noSong');
            const cArtist = document.getElementById('cinema-artist');
            if (cArtist) cArtist.textContent = this.t('player.selectSong');
        }
    },

    getLocale() {
        if (this.lang === 'en') return 'en-US';
        if (this.lang === 'ja') return 'ja-JP';
        if (this.lang === 'zh-CN') return 'zh-CN';
        return 'ko-KR';
    },
};

function t(key, vars, fallback) {
    return I18n.t(key, vars, fallback);
}

window.I18n = I18n;
window.t = t;
