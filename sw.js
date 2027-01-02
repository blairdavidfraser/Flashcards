const CACHE = 'dotlingo-v29';

const PRECACHE = [
    './',
    './manifest.json',
    './assets/css/styles.css',
    './assets/scripts/app.js',
    './assets/scripts/screens/ApplicationScreenDailyLog.js',
    './assets/scripts/data/DailyLog.js',
    './assets/scripts/screens/ApplicationScreenSettings.js',
    './assets/scripts/screens/ApplicationScreenCardEdit.js',
    './assets/scripts/screens/ApplicationScreenDatasetEdit.js',
    './assets/scripts/screens/ApplicationScreenStatistics.js',
    './assets/scripts/screens/ApplicationScreenStudy.js',
    './assets/scripts/game/Card.js',
    './assets/scripts/game/CardRank.js',
    './assets/scripts/game/CardScoring.js',
    './assets/scripts/game/CardSelection.js',
    './assets/scripts/data/Comment.js',
    './assets/scripts/data/Dataset.js',
    './assets/scripts/game/DeckSelection.js',
    './assets/scripts/game/Game.js',
    './assets/scripts/game/Gameplay.js',
    './assets/scripts/data/GitHubService.js',
    './assets/scripts/game/GlobalParameters.js',
    './assets/scripts/data/Settings.js',
    './assets/scripts/data/Persistence.js',
    './assets/scripts/data/Statistics.js',
    './assets/scripts/data/Utilities.js',
];

self.addEventListener('install', e => {
    e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)));
    self.skipWaiting();
});

self.addEventListener('activate', e => {
    e.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
        )
    );
    self.clients.claim();
});

// Network-first: always try the server, fall back to cache if offline.
self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    e.respondWith(
        fetch(e.request)
            .then(response => {
                const clone = response.clone();
                caches.open(CACHE).then(c => c.put(e.request, clone));
                return response;
            })
            .catch(() => caches.match(e.request))
    );
});
