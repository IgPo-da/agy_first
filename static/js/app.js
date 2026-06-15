// Application State
let allReleases = [];
let activeType = 'all';
let searchQuery = '';
let selectedUpdateId = null;

// DOM Elements
const btnRefresh = document.getElementById('btn-refresh');
const refreshIcon = document.getElementById('refresh-icon');
const searchInput = document.getElementById('search-input');
const filtersContainer = document.getElementById('type-filters-container');
const timelineList = document.getElementById('timeline-list');

// States
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const emptyState = document.getElementById('empty-state');
const btnRetry = document.getElementById('btn-retry');

// Stats
const statTotal = document.querySelector('#stat-total .stat-value');
const statFeatures = document.querySelector('#stat-features .stat-value');
const statChanges = document.querySelector('#stat-changes .stat-value');
const statLatestDate = document.querySelector('#stat-latest-date .stat-value');

// Composer Panel
const composerPlaceholder = document.getElementById('composer-placeholder');
const composerActive = document.getElementById('composer-active');
const tweetTextarea = document.getElementById('tweet-textarea');
const tweetCharCount = document.getElementById('tweet-char-count');
const btnCopyTweet = document.getElementById('btn-copy-tweet');
const btnPublishTweet = document.getElementById('btn-publish-tweet');
const feedbackMsg = document.getElementById('feedback-msg');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

// Event Listeners Setup
function setupEventListeners() {
    btnRefresh.addEventListener('click', fetchReleases);
    btnRetry.addEventListener('click', fetchReleases);
    
    // Search input handler
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        renderTimeline();
    });
    
    // Category filter click handler
    filtersContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-badge')) {
            // Update active state in UI
            document.querySelectorAll('.filter-badge').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            
            activeType = e.target.dataset.type;
            renderTimeline();
        }
    });

    // Character counter for Twitter Card
    tweetTextarea.addEventListener('input', updateCharCount);

    // Tweet sharing action
    btnPublishTweet.addEventListener('click', publishTweet);

    // Copy tweet action
    btnCopyTweet.addEventListener('click', copyTweetText);
}

// Fetch Releases from Flask Backend
async function fetchReleases() {
    // Show loading spinner
    loadingState.classList.remove('hidden');
    timelineList.classList.add('hidden');
    errorState.classList.add('hidden');
    emptyState.classList.add('hidden');
    refreshIcon.classList.add('spinning');
    btnRefresh.disabled = true;

    try {
        const response = await fetch('/api/releases');
        if (!response.ok) throw new Error('Network response was not ok');
        
        const result = await response.json();
        
        if (result.success) {
            allReleases = result.data;
            updateStats(allReleases);
            renderTimeline();
        } else {
            throw new Error(result.error || 'Failed to fetch release notes');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        errorState.classList.remove('hidden');
        timelineList.classList.add('hidden');
    } finally {
        loadingState.classList.add('hidden');
        refreshIcon.classList.remove('spinning');
        btnRefresh.disabled = false;
    }
}

// Calculate and Update Dashboard Stats
function updateStats(releases) {
    let totalCount = 0;
    let featureCount = 0;
    let changeCount = 0;
    let latestDate = '-';

    if (releases && releases.length > 0) {
        latestDate = releases[0].date;
        releases.forEach(day => {
            day.updates.forEach(update => {
                totalCount++;
                const type = update.type.toLowerCase();
                if (type.includes('feature')) {
                    featureCount++;
                } else {
                    changeCount++;
                }
            });
        });
    }

    statTotal.textContent = totalCount;
    statFeatures.textContent = featureCount;
    statChanges.textContent = changeCount;
    statLatestDate.textContent = latestDate;
}

// Render Timeline to DOM
function renderTimeline() {
    timelineList.innerHTML = '';
    
    let renderedCount = 0;

    allReleases.forEach((day, dayIndex) => {
        // Filter updates for this day
        const filteredUpdates = day.updates.filter(update => {
            const matchesType = (activeType === 'all') || 
                                (update.type.toLowerCase().includes(activeType));
            
            const matchesSearch = !searchQuery || 
                                  day.date.toLowerCase().includes(searchQuery) ||
                                  update.type.toLowerCase().includes(searchQuery) ||
                                  update.text.toLowerCase().includes(searchQuery);
            
            return matchesType && matchesSearch;
        });

        if (filteredUpdates.length > 0) {
            renderedCount += filteredUpdates.length;

            // Create Day Group
            const dayGroup = document.createElement('div');
            dayGroup.className = 'timeline-day';

            const dayTitle = document.createElement('h3');
            dayTitle.className = 'day-title';
            dayTitle.textContent = day.date;
            dayGroup.appendChild(dayTitle);

            const dayUpdatesContainer = document.createElement('div');
            dayUpdatesContainer.className = 'day-updates';

            filteredUpdates.forEach((update, updateIndex) => {
                // Generate a unique ID for this update card
                const uniqueId = `card-${dayIndex}-${updateIndex}`;
                
                const card = document.createElement('div');
                card.className = 'update-card';
                card.id = uniqueId;
                
                if (selectedUpdateId === uniqueId) {
                    card.classList.add('selected');
                }

                // Determine badge class
                let badgeClass = 'badge-other';
                const lowerType = update.type.toLowerCase();
                if (lowerType.includes('feature')) {
                    badgeClass = 'badge-feature';
                } else if (lowerType.includes('change') || lowerType.includes('fix')) {
                    badgeClass = 'badge-change';
                } else if (lowerType.includes('deprecation')) {
                    badgeClass = 'badge-deprecation';
                }

                card.innerHTML = `
                    <div class="card-header">
                        <span class="badge ${badgeClass}">${update.type}</span>
                        <div class="card-actions">
                            <button class="btn-select-tweet" aria-label="Select update to Tweet">
                                <svg viewBox="0 0 24 24" class="btn-icon" style="width:14px;height:14px;"><path fill="currentColor" d="M22.46,6C21.69,6.35 20.86,6.58 20,6.69C20.88,6.16 21.56,5.32 21.88,4.31C21.05,4.81 20.13,5.16 19.16,5.36C18.37,4.5 17.26,4 16,4C13.59,4 11.64,5.95 11.64,8.35C11.64,8.69 11.67,9.03 11.75,9.36C8.12,9.18 4.91,7.44 2.76,4.81C2.38,5.47 2.16,6.23 2.16,7.05C2.16,8.56 2.93,9.9 4.09,10.67C3.38,10.65 2.71,10.46 2.12,10.13C2.12,10.15 2.12,10.17 2.12,10.19C2.12,12.3 3.62,14.06 5.61,14.46C5.24,14.56 4.86,14.61 4.47,14.61C4.19,14.61 3.92,14.59 3.66,14.54C4.22,16.27 5.82,17.53 7.72,17.56C6.23,18.73 4.35,19.43 2.3,19.43C1.95,19.43 1.6,19.41 1.25,19.37C3.18,20.6 5.47,21.32 7.93,21.32C15.93,21.32 20.31,14.68 20.31,8.91C20.31,8.72 20.31,8.53 20.3,8.34C21.15,7.72 21.89,6.91 22.46,6Z"/></svg>
                                <span>${selectedUpdateId === uniqueId ? 'Selected' : 'Select to Tweet'}</span>
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        ${update.html}
                    </div>
                `;

                // Card and Select button click handling
                card.addEventListener('click', (e) => {
                    // Prevent trigger if clicking a link in body
                    if (e.target.tagName.toLowerCase() === 'a') return;
                    
                    selectUpdate(uniqueId, update, day.date, day.link);
                });

                dayUpdatesContainer.appendChild(card);
            });

            dayGroup.appendChild(dayUpdatesContainer);
            timelineList.appendChild(dayGroup);
        }
    });

    // Handle Empty/Rendering States
    if (renderedCount === 0) {
        emptyState.classList.remove('hidden');
        timelineList.classList.add('hidden');
    } else {
        emptyState.classList.add('hidden');
        timelineList.classList.remove('hidden');
    }
}

// Select an Update and Populate Composer
function selectUpdate(cardId, update, date, link) {
    // Toggle/update selected state
    document.querySelectorAll('.update-card').forEach(c => {
        c.classList.remove('selected');
        const selectBtnText = c.querySelector('.btn-select-tweet span');
        if (selectBtnText) selectBtnText.textContent = 'Select to Tweet';
    });

    if (selectedUpdateId === cardId) {
        // Deselect
        selectedUpdateId = null;
        composerActive.classList.add('hidden');
        composerPlaceholder.classList.remove('hidden');
    } else {
        // Select new card
        selectedUpdateId = cardId;
        const selectedCard = document.getElementById(cardId);
        if (selectedCard) {
            selectedCard.classList.add('selected');
            const selectBtnText = selectedCard.querySelector('.btn-select-tweet span');
            if (selectBtnText) selectBtnText.textContent = 'Selected';
        }

        // Generate Tweet Text
        const tweetText = generateTweetText(update, date, link);
        
        // Show composer
        composerPlaceholder.classList.add('hidden');
        composerActive.classList.remove('hidden');
        
        // Populate text
        tweetTextarea.value = tweetText;
        updateCharCount();
    }
}

// Format and Truncate Release Content for Twitter X
function generateTweetText(update, date, link) {
    const emojiMap = {
        'feature': '🚀',
        'change': '⚙️',
        'deprecation': '⚠️',
        'update': '📢',
        'fix': '🔧'
    };
    
    // Find matching emoji
    let emoji = '📢';
    const lowerType = update.type.toLowerCase();
    for (const [key, val] of Object.entries(emojiMap)) {
        if (lowerType.includes(key)) {
            emoji = val;
            break;
        }
    }

    const header = `${emoji} BigQuery ${update.type} (${date}):\n`;
    
    // Default fallback link if none provided
    const docLink = link || 'https://cloud.google.com/bigquery/docs/release-notes';
    const footer = `\n\nRead more: ${docLink}\n#BigQuery #GCP`;
    
    // Total available characters for snippet
    const maxSnippetLen = 280 - header.length - footer.length;
    
    let snippet = update.text;
    if (snippet.length > maxSnippetLen) {
        // Truncate cleanly
        snippet = snippet.substring(0, maxSnippetLen - 3) + '...';
    }
    
    return `${header}${snippet}${footer}`;
}

// Update character counter in Twitter Card Mockup
function updateCharCount() {
    const len = tweetTextarea.value.length;
    tweetCharCount.textContent = `${len} / 280`;

    // Apply color states depending on length
    tweetCharCount.className = 'x-char-counter';
    if (len > 280) {
        tweetCharCount.classList.add('error');
    } else if (len >= 260) {
        tweetCharCount.classList.add('warning');
    }
}

// Publish Tweet via Twitter Web Intent
function publishTweet() {
    const text = tweetTextarea.value;
    if (text.length > 280) {
        alert('Your tweet exceeds the 280 character limit. Please shorten it before posting.');
        return;
    }
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
}

// Copy Tweet text to Clipboard
function copyTweetText() {
    const text = tweetTextarea.value;
    navigator.clipboard.writeText(text).then(() => {
        // Show success indicator
        feedbackMsg.classList.remove('hidden');
        
        // Hide after 2 seconds
        setTimeout(() => {
            feedbackMsg.classList.add('hidden');
        }, 2000);
    }).catch(err => {
        console.error('Could not copy text: ', err);
        alert('Failed to copy to clipboard. Please copy it manually.');
    });
}
