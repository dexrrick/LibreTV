// TMDB 热门电影电视剧推荐功能 (替换豆瓣)

const TMDB_API_KEY = 'c585e2d1ff59d7425c5e49d79927df34';
const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG = 'https://image.tmdb.org/t/p/w300';
const TMDB_LANG = 'zh-CN';

// 电影标签 -> TMDB参数映射
const movieTagMap = {
    '热门':     { endpoint: '/movie/popular' },
    '最新':     { endpoint: '/movie/now_playing' },
    '高分':     { endpoint: '/movie/top_rated' },
    '即将上映': { endpoint: '/movie/upcoming' },
    '动作':     { endpoint: '/discover/movie', params: { with_genres: '28' } },
    '喜剧':     { endpoint: '/discover/movie', params: { with_genres: '35' } },
    '爱情':     { endpoint: '/discover/movie', params: { with_genres: '10749' } },
    '科幻':     { endpoint: '/discover/movie', params: { with_genres: '878' } },
    '悬疑':     { endpoint: '/discover/movie', params: { with_genres: '9648' } },
    '恐怖':     { endpoint: '/discover/movie', params: { with_genres: '27' } },
    '动画':     { endpoint: '/discover/movie', params: { with_genres: '16' } },
    '纪录片':   { endpoint: '/discover/movie', params: { with_genres: '99' } },
    '华语':     { endpoint: '/discover/movie', params: { with_original_language: 'zh' } },
    '日本':     { endpoint: '/discover/movie', params: { with_original_language: 'ja' } },
    '韩国':     { endpoint: '/discover/movie', params: { with_original_language: 'ko' } },
    '欧美':     { endpoint: '/discover/movie', params: { with_original_language: 'en' } },
};

// 电视剧标签 -> TMDB参数映射
const tvTagMap = {
    '热门':     { endpoint: '/tv/popular' },
    '最新':     { endpoint: '/tv/on_the_air' },
    '高分':     { endpoint: '/tv/top_rated' },
    '今日播出': { endpoint: '/tv/airing_today' },
    '美剧':     { endpoint: '/discover/tv', params: { with_origin_country: 'US' } },
    '英剧':     { endpoint: '/discover/tv', params: { with_origin_country: 'GB' } },
    '韩剧':     { endpoint: '/discover/tv', params: { with_origin_country: 'KR' } },
    '日剧':     { endpoint: '/discover/tv', params: { with_origin_country: 'JP', with_genres: '18|10759' } },
    '国产剧':   { endpoint: '/discover/tv', params: { with_origin_country: 'CN' } },
    '港剧':     { endpoint: '/discover/tv', params: { with_origin_country: 'HK' } },
    '日本动画': { endpoint: '/discover/tv', params: { with_origin_country: 'JP', with_genres: '16' } },
    '综艺':     { endpoint: '/discover/tv', params: { with_genres: '10767' } },
    '纪录片':   { endpoint: '/discover/tv', params: { with_genres: '99' } },
    '悬疑':     { endpoint: '/discover/tv', params: { with_genres: '9648' } },
};

let defaultMovieTags = Object.keys(movieTagMap);
let defaultTvTags = Object.keys(tvTagMap);

let movieTags = [];
let tvTags = [];

// 加载用户标签
function loadUserTags() {
    try {
        const savedMovieTags = localStorage.getItem('userMovieTags');
        const savedTvTags = localStorage.getItem('userTvTags');
        movieTags = savedMovieTags ? JSON.parse(savedMovieTags).filter(t => movieTagMap[t]) : [...defaultMovieTags];
        tvTags = savedTvTags ? JSON.parse(savedTvTags).filter(t => tvTagMap[t]) : [...defaultTvTags];
        // Ensure 热门 always present
        if (!movieTags.includes('热门')) movieTags.unshift('热门');
        if (!tvTags.includes('热门')) tvTags.unshift('热门');
    } catch (e) {
        movieTags = [...defaultMovieTags];
        tvTags = [...defaultTvTags];
    }
}

// 保存用户标签
function saveUserTags() {
    try {
        localStorage.setItem('userMovieTags', JSON.stringify(movieTags));
        localStorage.setItem('userTvTags', JSON.stringify(tvTags));
    } catch (e) {
        showToast('保存标签失败', 'error');
    }
}

let doubanMovieTvCurrentSwitch = 'movie';
let doubanCurrentTag = '热门';
let doubanPageStart = 0;
let tmdbCurrentPage = 1;
const doubanPageSize = 16;

// 初始化
function initDouban() {
    const doubanToggle = document.getElementById('doubanToggle');
    if (doubanToggle) {
        const isEnabled = localStorage.getItem('doubanEnabled') === 'true';
        doubanToggle.checked = isEnabled;

        const toggleBg = doubanToggle.nextElementSibling;
        const toggleDot = toggleBg.nextElementSibling;
        if (isEnabled) {
            toggleBg.classList.add('bg-pink-600');
            toggleDot.classList.add('translate-x-6');
        }

        doubanToggle.addEventListener('change', function (e) {
            const isChecked = e.target.checked;
            localStorage.setItem('doubanEnabled', isChecked);
            if (isChecked) {
                toggleBg.classList.add('bg-pink-600');
                toggleDot.classList.add('translate-x-6');
            } else {
                toggleBg.classList.remove('bg-pink-600');
                toggleDot.classList.remove('translate-x-6');
            }
            updateDoubanVisibility();
        });

        updateDoubanVisibility();
        window.scrollTo(0, 0);
    }

    loadUserTags();
    renderDoubanMovieTvSwitch();
    renderDoubanTags();
    setupDoubanRefreshBtn();

    if (localStorage.getItem('doubanEnabled') === 'true') {
        renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
    }
}

function updateDoubanVisibility() {
    const doubanArea = document.getElementById('doubanArea');
    if (!doubanArea) return;

    const isEnabled = localStorage.getItem('doubanEnabled') === 'true';
    const isSearching = document.getElementById('resultsArea') &&
        !document.getElementById('resultsArea').classList.contains('hidden');

    if (isEnabled && !isSearching) {
        doubanArea.classList.remove('hidden');
        if (document.getElementById('douban-results').children.length === 0) {
            renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
        }
    } else {
        doubanArea.classList.add('hidden');
    }
}

function fillSearchInput(title) {
    if (!title) return;
    const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const input = document.getElementById('searchInput');
    if (input) {
        input.value = safeTitle;
        input.focus();
        showToast('已填充搜索内容，点击搜索按钮开始搜索', 'info');
    }
}

function fillAndSearch(title) {
    if (!title) return;
    const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const input = document.getElementById('searchInput');
    if (input) {
        input.value = safeTitle;
        search();
        try {
            const encodedQuery = encodeURIComponent(safeTitle);
            window.history.pushState({ search: safeTitle }, `搜索: ${safeTitle} - LibreTV`, `/s=${encodedQuery}`);
            document.title = `搜索: ${safeTitle} - LibreTV`;
        } catch (e) {}
    }
}

async function fillAndSearchWithDouban(title) {
    if (!title) return;
    const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const input = document.getElementById('searchInput');
    if (input) {
        input.value = safeTitle;
        await search();
        try {
            const encodedQuery = encodeURIComponent(safeTitle);
            window.history.pushState({ search: safeTitle }, `搜索: ${safeTitle} - LibreTV`, `/s=${encodedQuery}`);
            document.title = `搜索: ${safeTitle} - LibreTV`;
        } catch (e) {}
        if (window.innerWidth <= 768) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }
}

// 渲染电影/电视剧切换器
function renderDoubanMovieTvSwitch() {
    const movieToggle = document.getElementById('douban-movie-toggle');
    const tvToggle = document.getElementById('douban-tv-toggle');
    if (!movieToggle || !tvToggle) return;

    movieToggle.addEventListener('click', function () {
        if (doubanMovieTvCurrentSwitch !== 'movie') {
            movieToggle.classList.add('bg-pink-600', 'text-white');
            movieToggle.classList.remove('text-gray-300');
            tvToggle.classList.remove('bg-pink-600', 'text-white');
            tvToggle.classList.add('text-gray-300');
            doubanMovieTvCurrentSwitch = 'movie';
            doubanCurrentTag = '热门';
            tmdbCurrentPage = 1;
            renderDoubanTags();
            setupDoubanRefreshBtn();
            if (localStorage.getItem('doubanEnabled') === 'true') {
                renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
            }
        }
    });

    tvToggle.addEventListener('click', function () {
        if (doubanMovieTvCurrentSwitch !== 'tv') {
            tvToggle.classList.add('bg-pink-600', 'text-white');
            tvToggle.classList.remove('text-gray-300');
            movieToggle.classList.remove('bg-pink-600', 'text-white');
            movieToggle.classList.add('text-gray-300');
            doubanMovieTvCurrentSwitch = 'tv';
            doubanCurrentTag = '热门';
            tmdbCurrentPage = 1;
            renderDoubanTags();
            setupDoubanRefreshBtn();
            if (localStorage.getItem('doubanEnabled') === 'true') {
                renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
            }
        }
    });
}

// 渲染标签选择器
function renderDoubanTags() {
    const tagContainer = document.getElementById('douban-tags');
    if (!tagContainer) return;

    const currentTags = doubanMovieTvCurrentSwitch === 'movie' ? movieTags : tvTags;
    tagContainer.innerHTML = '';

    // 管理标签按钮
    const manageBtn = document.createElement('button');
    manageBtn.className = 'py-1.5 px-3.5 rounded text-sm font-medium transition-all duration-300 bg-[#1a1a1a] text-gray-300 hover:bg-pink-700 hover:text-white border border-[#333] hover:border-white';
    manageBtn.innerHTML = '<span class="flex items-center"><svg class="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>管理标签</span>';
    manageBtn.onclick = showTagManageModal;
    tagContainer.appendChild(manageBtn);

    currentTags.forEach(tag => {
        const btn = document.createElement('button');
        const isActive = tag === doubanCurrentTag;
        btn.className = 'py-1.5 px-3.5 rounded text-sm font-medium transition-all duration-300 border ' +
            (isActive ? 'bg-pink-600 text-white shadow-md border-white' : 'bg-[#1a1a1a] text-gray-300 hover:bg-pink-700 hover:text-white border-[#333] hover:border-white');
        btn.textContent = tag;
        btn.onclick = function () {
            if (doubanCurrentTag !== tag) {
                doubanCurrentTag = tag;
                tmdbCurrentPage = 1;
                doubanPageStart = 0;
                renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
                renderDoubanTags();
            }
        };
        tagContainer.appendChild(btn);
    });
}

// 换一批按钮
function setupDoubanRefreshBtn() {
    const btn = document.getElementById('douban-refresh');
    if (!btn) return;
    btn.onclick = function () {
        tmdbCurrentPage++;
        if (tmdbCurrentPage > 10) tmdbCurrentPage = 1;
        renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
    };
}

// 主渲染函数 - 调用TMDB
function renderRecommend(tag, pageLimit, pageStart) {
    const container = document.getElementById('douban-results');
    if (!container) return;

    const loadingHTML = `
        <div class="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-10">
            <div class="flex items-center justify-center">
                <div class="w-6 h-6 border-2 border-pink-500 border-t-transparent rounded-full animate-spin inline-block"></div>
                <span class="text-pink-500 ml-4">加载中...</span>
            </div>
        </div>`;
    container.classList.add('relative');
    container.insertAdjacentHTML('beforeend', loadingHTML);

    fetchTMDBData(tag)
        .then(items => renderTMDBCards(items, container))
        .catch(err => {
            console.error('TMDB fetch error:', err);
            container.innerHTML = `
                <div class="col-span-full text-center py-8">
                    <div class="text-red-400">❌ 获取数据失败，请稍后重试</div>
                </div>`;
        });
}

// 获取TMDB数据
async function fetchTMDBData(tag) {
    const isMovie = doubanMovieTvCurrentSwitch === 'movie';
    const tagMap = isMovie ? movieTagMap : tvTagMap;
    const tagConfig = tagMap[tag] || (isMovie ? movieTagMap['热门'] : tvTagMap['热门']);

    const params = new URLSearchParams({
        api_key: TMDB_API_KEY,
        language: TMDB_LANG,
        page: tmdbCurrentPage,
        ...(tagConfig.params || {})
    });

    const url = `${TMDB_BASE}${tagConfig.endpoint}?${params}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`TMDB HTTP ${res.status}`);
    const data = await res.json();

    // Normalize to common format
    return (data.results || []).slice(0, 16).map(item => ({
        title: item.title || item.name || '',
        cover: item.poster_path ? `${TMDB_IMG}${item.poster_path}` : '',
        rate: item.vote_average ? item.vote_average.toFixed(1) : '',
        year: (item.release_date || item.first_air_date || '').slice(0, 4),
        tmdb_id: item.id,
        media_type: isMovie ? 'movie' : 'tv',
        url: `https://www.themoviedb.org/${isMovie ? 'movie' : 'tv'}/${item.id}`
    }));
}

// 渲染TMDB卡片 (same layout as original Douban cards)
function renderTMDBCards(items, container) {
    // Remove loading overlay
    const overlay = container.querySelector('.absolute.inset-0');
    if (overlay) overlay.remove();

    const fragment = document.createDocumentFragment();

    if (!items || items.length === 0) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'col-span-full text-center py-8';
        emptyEl.innerHTML = '<div class="text-pink-500">❌ 暂无数据，请尝试其他分类或刷新</div>';
        fragment.appendChild(emptyEl);
    } else {
        items.forEach(item => {
            const card = document.createElement('div');
            card.className = 'bg-[#111] hover:bg-[#222] transition-all duration-300 rounded-lg overflow-hidden flex flex-col transform hover:scale-105 shadow-md hover:shadow-lg';

            const safeTitle = item.title
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');

            const safeRate = (item.rate || '暂无')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');

            // TMDB images are always HTTPS — no proxy needed
            const coverHtml = item.cover
                ? `<img src="${item.cover}" alt="${safeTitle}"
                        class="w-full h-full object-cover transition-transform duration-500 hover:scale-110"
                        onerror="this.onerror=null; this.style.display='none';"
                        loading="lazy">`
                : `<div class="w-full h-full bg-[#222] flex items-center justify-center text-gray-500 text-sm">无封面</div>`;

            card.innerHTML = `
                <div class="relative w-full aspect-[2/3] overflow-hidden cursor-pointer" onclick="fillAndSearchWithDouban('${safeTitle}')">
                    ${coverHtml}
                    <div class="absolute inset-0 bg-gradient-to-t from-black to-transparent opacity-60"></div>
                    <div class="absolute bottom-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded-sm">
                        <span class="text-yellow-400">★</span> ${safeRate}
                    </div>
                    <div class="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded-sm hover:bg-[#333] transition-colors">
                        <a href="${item.url}" target="_blank" rel="noopener noreferrer" title="在TMDB查看" onclick="event.stopPropagation();">
                            🔗
                        </a>
                    </div>
                </div>
                <div class="p-2 text-center bg-[#111]">
                    <button onclick="fillAndSearchWithDouban('${safeTitle}')"
                            class="text-sm font-medium text-white truncate w-full hover:text-pink-400 transition"
                            title="${safeTitle}">
                        ${safeTitle}
                    </button>
                </div>
            `;

            fragment.appendChild(card);
        });
    }

    container.innerHTML = '';
    container.appendChild(fragment);
}

// 重置到首页
function resetToHome() {
    resetSearchArea();
    updateDoubanVisibility();
}

// 标签管理模态框
function showTagManageModal() {
    let modal = document.getElementById('tagManageModal');
    if (modal) document.body.removeChild(modal);

    modal = document.createElement('div');
    modal.id = 'tagManageModal';
    modal.className = 'fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-40';

    const isMovie = doubanMovieTvCurrentSwitch === 'movie';
    const currentTags = isMovie ? movieTags : tvTags;
    const allTags = isMovie ? defaultMovieTags : defaultTvTags;

    modal.innerHTML = `
        <div class="bg-[#191919] rounded-lg p-6 max-w-md w-full max-h-[90vh] overflow-y-auto relative">
            <button id="closeTagModal" class="absolute top-4 right-4 text-gray-400 hover:text-white text-xl">&times;</button>
            <h3 class="text-xl font-bold text-white mb-4">标签管理 (${isMovie ? '电影' : '电视剧'})</h3>
            <div class="mb-4">
                <div class="flex justify-between items-center mb-2">
                    <h4 class="text-lg font-medium text-gray-300">标签列表</h4>
                    <button id="resetTagsBtn" class="text-xs px-2 py-1 bg-gray-700 hover:bg-gray-600 text-white rounded">恢复默认标签</button>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4" id="tagsGrid">
                    ${currentTags.length ? currentTags.map(tag => {
                        const canDelete = tag !== '热门';
                        return `
                            <div class="bg-[#1a1a1a] text-gray-300 py-1.5 px-3 rounded text-sm font-medium flex justify-between items-center group">
                                <span>${tag}</span>
                                ${canDelete
                                    ? `<button class="delete-tag-btn text-gray-500 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity" data-tag="${tag}">✕</button>`
                                    : `<span class="text-gray-500 text-xs italic opacity-0 group-hover:opacity-100">必需</span>`}
                            </div>`;
                    }).join('') : `<div class="col-span-full text-center py-4 text-gray-500">无标签，请添加或恢复默认</div>`}
                </div>
            </div>
            <div class="border-t border-gray-700 pt-4">
                <h4 class="text-lg font-medium text-gray-300 mb-3">添加新标签</h4>
                <div class="grid grid-cols-2 gap-2 mb-3">
                    ${allTags.filter(t => !currentTags.includes(t)).map(t =>
                        `<button class="add-preset-btn text-xs bg-[#222] hover:bg-pink-800 text-gray-300 hover:text-white px-2 py-1.5 rounded border border-[#333]" data-tag="${t}">${t}</button>`
                    ).join('')}
                </div>
                <form id="addTagForm" class="flex items-center">
                    <input type="text" id="newTagInput" placeholder="自定义标签..."
                           class="flex-1 bg-[#222] text-white border border-gray-700 rounded px-3 py-2 focus:outline-none focus:border-pink-500">
                    <button type="submit" class="ml-2 bg-pink-600 hover:bg-pink-700 text-white px-4 py-2 rounded">添加</button>
                </form>
                <p class="text-xs text-gray-500 mt-2">提示：只有预设标签才有对应的TMDB数据源</p>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    setTimeout(() => document.getElementById('newTagInput').focus(), 100);

    document.getElementById('closeTagModal').addEventListener('click', () => document.body.removeChild(modal));
    modal.addEventListener('click', e => { if (e.target === modal) document.body.removeChild(modal); });
    document.getElementById('resetTagsBtn').addEventListener('click', () => { resetTagsToDefault(); showTagManageModal(); });

    document.querySelectorAll('.delete-tag-btn').forEach(btn => {
        btn.addEventListener('click', function () { deleteTag(this.getAttribute('data-tag')); showTagManageModal(); });
    });

    document.querySelectorAll('.add-preset-btn').forEach(btn => {
        btn.addEventListener('click', function () { addTag(this.getAttribute('data-tag')); showTagManageModal(); });
    });

    document.getElementById('addTagForm').addEventListener('submit', function (e) {
        e.preventDefault();
        const input = document.getElementById('newTagInput');
        const newTag = input.value.trim();
        if (newTag) { addTag(newTag); input.value = ''; showTagManageModal(); }
    });
}

function addTag(tag) {
    const safeTag = tag.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const isMovie = doubanMovieTvCurrentSwitch === 'movie';
    const currentTags = isMovie ? movieTags : tvTags;

    if (currentTags.some(t => t.toLowerCase() === safeTag.toLowerCase())) {
        showToast('标签已存在', 'warning');
        return;
    }

    if (isMovie) movieTags.push(safeTag); else tvTags.push(safeTag);
    saveUserTags();
    renderDoubanTags();
    showToast('标签添加成功', 'success');
}

function deleteTag(tag) {
    if (tag === '热门') { showToast('热门标签不能删除', 'warning'); return; }
    const isMovie = doubanMovieTvCurrentSwitch === 'movie';
    const currentTags = isMovie ? movieTags : tvTags;
    const index = currentTags.indexOf(tag);
    if (index !== -1) {
        currentTags.splice(index, 1);
        saveUserTags();
        if (doubanCurrentTag === tag) {
            doubanCurrentTag = '热门';
            tmdbCurrentPage = 1;
            renderRecommend(doubanCurrentTag, doubanPageSize, 0);
        }
        renderDoubanTags();
        showToast('标签删除成功', 'success');
    }
}

function resetTagsToDefault() {
    const isMovie = doubanMovieTvCurrentSwitch === 'movie';
    if (isMovie) movieTags = [...defaultMovieTags]; else tvTags = [...defaultTvTags];
    doubanCurrentTag = '热门';
    tmdbCurrentPage = 1;
    saveUserTags();
    renderDoubanTags();
    renderRecommend(doubanCurrentTag, doubanPageSize, 0);
    showToast('已恢复默认标签', 'success');
}

// 加载首页内容
document.addEventListener('DOMContentLoaded', initDouban);
