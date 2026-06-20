// BigQuery Release Insights - Core Frontend JavaScript

// Global state variables
let allUpdates = [];
let filteredUpdates = [];
let activeFilter = 'all';
let searchQuery = '';
let activeSort = 'newest';
let currentTweetData = null;
let currentTheme = localStorage.getItem('theme') || 'dark';

// Emojis list to cycle through in the tweet composer
const COMPOSER_EMOJIS = ['📢', '🚀', '💡', '🔥', '🛠️', '⚡'];
let currentEmojiIndex = 0;

// DOM Elements
const elements = {
    refreshBtn: document.getElementById('refresh-btn'),
    refreshIcon: document.getElementById('refresh-icon'),
    syncStatus: document.getElementById('sync-status'),
    statsDashboard: document.getElementById('stats-dashboard'),
    searchInput: document.getElementById('search-input'),
    filterPills: document.querySelectorAll('.filter-pills .pill'),
    sortSelect: document.getElementById('sort-select'),
    loadingContainer: document.getElementById('loading-container'),
    emptyState: document.getElementById('empty-state'),
    notesContainer: document.getElementById('notes-container'),
    exportCsvBtn: document.getElementById('export-csv-btn'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeIconDark: document.getElementById('theme-icon-dark'),
    themeIconLight: document.getElementById('theme-icon-light'),
    
    // Modal elements
    tweetModal: document.getElementById('tweet-modal'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCounter: document.getElementById('char-counter'),
    ringProgress: document.getElementById('ring-progress'),
    charCountIndicator: document.getElementById('char-count-indicator'),
    tweetWarningBox: document.getElementById('tweet-warning-box'),
    submitTweetBtn: document.getElementById('submit-tweet-btn'),
    copyTweetBtn: document.getElementById('copy-tweet-btn'),
    
    // Composer helpers
    helperTruncate: document.getElementById('helper-truncate'),
    helperTags: document.getElementById('helper-tags'),
    helperEmoji: document.getElementById('helper-emoji'),
    
    // Toast
    toastContainer: document.getElementById('toast-container')
};

// Start application
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    applyTheme(currentTheme);
    loadReleases();
    setupEventListeners();
}

// Event Listeners Setup
function setupEventListeners() {
    // Refresh button
    elements.refreshBtn.addEventListener('click', () => {
        loadReleases(true);
    });

    // Export CSV button
    if (elements.exportCsvBtn) {
        elements.exportCsvBtn.addEventListener('click', () => {
            exportToCSV();
        });
    }

    // Theme Toggle button
    if (elements.themeToggleBtn) {
        elements.themeToggleBtn.addEventListener('click', toggleTheme);
    }

    // Search input
    elements.searchInput.addEventListener('input', debounce((e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        applyFilters();
    }, 200));

    // Sort select
    elements.sortSelect.addEventListener('change', (e) => {
        activeSort = e.target.value;
        applyFilters();
    });

    // Filter pills
    elements.filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            elements.filterPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            activeFilter = pill.getAttribute('data-filter');
            syncActiveMetricCard();
            applyFilters();
        });
    });

    // Stats dashboard cards integration
    elements.statsDashboard.querySelectorAll('.stat-card').forEach(card => {
        card.addEventListener('click', () => {
            const category = card.getAttribute('data-category');
            
            // Remove active style from all cards
            elements.statsDashboard.querySelectorAll('.stat-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            
            // Sync pill
            elements.filterPills.forEach(pill => {
                const pillFilter = pill.getAttribute('data-filter');
                if ((category === 'All' && pillFilter === 'all') || (category === pillFilter)) {
                    pill.click();
                }
            });
        });
    });

    // Modal close
    elements.closeModalBtn.addEventListener('click', hideModal);
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) {
            hideModal();
        }
    });
    
    // Handle Escape key to close modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !elements.tweetModal.classList.contains('hidden')) {
            hideModal();
        }
    });

    // Tweet text change
    elements.tweetTextarea.addEventListener('input', updateTweetComposerLength);

    // Helper: Truncate
    elements.helperTruncate.addEventListener('click', () => {
        if (!currentTweetData) return;
        autoTruncateTweet();
    });

    // Helper: Toggle hashtags
    elements.helperTags.addEventListener('click', () => {
        elements.helperTags.classList.toggle('active');
        regenerateTweetDraft();
    });

    // Helper: Cycle emoji
    elements.helperEmoji.addEventListener('click', () => {
        currentEmojiIndex = (currentEmojiIndex + 1) % COMPOSER_EMOJIS.length;
        elements.helperEmoji.textContent = COMPOSER_EMOJIS[currentEmojiIndex] + " Emoji";
        regenerateTweetDraft();
    });

    // Share to Twitter
    elements.submitTweetBtn.addEventListener('click', () => {
        const text = elements.tweetTextarea.value;
        const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(shareUrl, '_blank', 'width=600,height=400,resizable=yes');
        showToast('Redirected to X (Twitter) sharing composer', 'success');
        hideModal();
    });

    // Copy to clipboard
    elements.copyTweetBtn.addEventListener('click', () => {
        const text = elements.tweetTextarea.value;
        navigator.clipboard.writeText(text).then(() => {
            showToast('Tweet copied to clipboard!', 'success');
        }).catch(err => {
            showToast('Failed to copy text', 'error');
            console.error('Clipboard copy failed: ', err);
        });
    });
}

// Fetch releases from Python backend API
function loadReleases(refresh = false) {
    showLoading();
    
    let url = '/api/releases';
    if (refresh) {
        url += '?refresh=true';
        showToast('Fetching latest release notes from Google Cloud...', 'info');
    }

    fetch(url)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Server returned HTTP ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (data.status === 'error') {
                throw new Error(data.message);
            }
            
            // Format feed
            processReleaseData(data.data);
            
            // Set stats sync status
            const sourceText = data.source === 'cache' ? 'Cached' : 'Synced';
            elements.syncStatus.textContent = `${sourceText} ${getFormattedTime()}`;
            
            if (data.status === 'warning') {
                showToast(data.message, 'warning');
            } else if (refresh) {
                showToast('Release notes successfully updated!', 'success');
            }
        })
        .catch(err => {
            console.error('Error fetching release notes:', err);
            showToast(err.message || 'Failed to sync release notes', 'error');
            elements.syncStatus.textContent = 'Sync failed';
            
            // If empty, hide loading and show empty state
            if (allUpdates.length === 0) {
                elements.loadingContainer.classList.add('hidden');
                elements.emptyState.classList.remove('hidden');
            }
        });
}

// Process XML parsed output into a flat list of individual updates
function processReleaseData(feedData) {
    const rawEntries = feedData.entries || [];
    const flatUpdates = [];
    
    rawEntries.forEach(entry => {
        const date = entry.date;
        const link = entry.link;
        const entryUpdates = entry.updates || [];
        
        entryUpdates.forEach((up, index) => {
            flatUpdates.push({
                id: `${entry.id || 'entry'}_${index}`,
                date: date,
                link: link,
                category: up.category || 'General',
                html: up.html || '',
                text: up.text || ''
            });
        });
    });
    
    allUpdates = flatUpdates;
    calculateStats();
    applyFilters();
}

// Stats calculator
function calculateStats() {
    const counts = {
        total: allUpdates.length,
        Feature: 0,
        Announcement: 0,
        Change: 0,
        Issue: 0,
        Breaking: 0
    };
    
    allUpdates.forEach(item => {
        if (counts[item.category] !== undefined) {
            counts[item.category]++;
        } else {
            // Unmapped categories fall into Change or general
            counts.Change++;
        }
    });

    document.getElementById('stat-total').textContent = counts.total;
    document.getElementById('stat-feature').textContent = counts.Feature;
    document.getElementById('stat-announcement').textContent = counts.Announcement;
    document.getElementById('stat-change').textContent = counts.Change;
    document.getElementById('stat-issue').textContent = counts.Issue;
    document.getElementById('stat-breaking').textContent = counts.Breaking;
}

// Sync visual active stat card state
function syncActiveMetricCard() {
    elements.statsDashboard.querySelectorAll('.stat-card').forEach(card => {
        card.classList.remove('active');
        const category = card.getAttribute('data-category');
        if (category === 'All' && activeFilter === 'all') {
            card.classList.add('active');
        } else if (category === activeFilter) {
            card.classList.add('active');
        }
    });
}

// Apply searches, pill filters, and sorting
function applyFilters() {
    // 1. Filter by category
    filteredUpdates = allUpdates.filter(item => {
        if (activeFilter === 'all') return true;
        return item.category.toLowerCase() === activeFilter.toLowerCase();
    });
    
    // 2. Filter by search query
    if (searchQuery) {
        filteredUpdates = filteredUpdates.filter(item => {
            return item.text.toLowerCase().includes(searchQuery) ||
                   item.category.toLowerCase().includes(searchQuery) ||
                   item.date.toLowerCase().includes(searchQuery);
        });
    }
    
    // 3. Sort
    filteredUpdates.sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        
        if (activeSort === 'newest') {
            return dateB - dateA;
        } else {
            return dateA - dateB;
        }
    });
    
    renderCards();
}

// Render filtered card outputs
function renderCards() {
    elements.loadingContainer.classList.add('hidden');
    elements.notesContainer.innerHTML = '';
    
    if (filteredUpdates.length === 0) {
        elements.emptyState.classList.remove('hidden');
        return;
    }
    
    elements.emptyState.classList.add('hidden');
    
    filteredUpdates.forEach(update => {
        const card = document.createElement('article');
        card.className = 'release-card';
        card.style.setProperty('--cat-color', `var(--color-${update.category.toLowerCase()}, var(--color-general))`);
        card.style.setProperty('--cat-color-rgb', `var(--color-${update.category.toLowerCase()}-rgb, var(--color-general-rgb))`);
        
        // Render alternate link SVG
        const cardHTML = `
            <div class="card-header">
                <div class="card-meta">
                    <span class="badge">${update.category}</span>
                    <span class="card-date">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M19 4H18V2H16V4H8V2H6V4H5C3.89 4 3.01 4.9 3.01 6L3 20C3 21.1 3.89 22 5 22H19C20.1 22 21 21.1 21 20V6C21 4.9 20.1 4 19 4ZM19 20H5V9H19V20ZM7 11H12V16H7V11Z" fill="currentColor"/>
                        </svg>
                        <span>${update.date}</span>
                    </span>
                </div>
            </div>
            <div class="card-body">
                ${update.html}
            </div>
            <div class="card-footer">
                <a href="${update.link}" target="_blank" rel="noopener noreferrer" class="btn-link">
                    <span>Official Release Notes</span>
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M19 19H5V5H12V3H5C3.89 3 3 3.9 3 5V19C3 20.1 3.89 21 5 21H19C20.1 21 21 20.1 21 19V12H19V19ZM14 3V5H17.59L7.76 14.83L9.17 16.24L19 6.41V10H21V3H14Z" fill="currentColor"/>
                    </svg>
                </a>
                <div class="card-actions">
                    <button class="btn btn-copy" onclick="copyUpdateText('${update.id}')" title="Copy clean text to clipboard">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M16 1H4C2.9 1 2 1.9 2 3V17H4V3H16V1ZM19 5H8C6.9 5 6 5.9 6 7V21C6 22.1 6.9 23 8 23H19C20.1 23 21 22.1 21 21V7C21 5.9 20.1 5 19 5ZM19 21H8V7H19V21Z" fill="currentColor"/>
                        </svg>
                        <span>Copy</span>
                    </button>
                    <button class="btn btn-tweet" onclick="openTweetComposer('${update.id}')" title="Open composer to tweet update">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M22.46 6C21.69 6.35 20.86 6.58 20 6.69C20.88 6.16 21.56 5.32 21.88 4.31C21.05 4.81 20.13 5.16 19.16 5.36C18.37 4.5 17.26 4 16 4C13.65 4 11.73 5.92 11.73 8.29C11.73 8.63 11.77 8.96 11.84 9.27C8.28 9.09 5.11 7.38 3 4.79C2.63 5.42 2.42 6.16 2.42 6.94C2.42 8.43 3.17 9.75 4.33 10.5C3.62 10.5 2.96 10.3 2.38 10C2.38 10 2.38 10 2.38 10.03C2.38 12.11 3.86 13.85 5.82 14.24C5.46 14.34 5.08 14.39 4.69 14.39C4.42 14.39 4.15 14.36 3.89 14.31C4.43 16 6 17.26 7.89 17.29C6.43 18.45 4.58 19.13 2.58 19.13C2.23 19.13 1.9 19.11 1.57 19.07C3.48 20.29 5.75 21 8.19 21C16.14 21 20.48 14.41 20.48 8.7C20.48 8.51 20.48 8.32 20.47 8.13C21.32 7.51 22.06 6.81 22.46 6Z" fill="currentColor"/>
                        </svg>
                        <span>Tweet</span>
                    </button>
                </div>
            </div>
        `;
        
        card.innerHTML = cardHTML;
        elements.notesContainer.appendChild(card);
    });
}

// Loading indicator toggle
function showLoading() {
    elements.loadingContainer.classList.remove('hidden');
    elements.notesContainer.innerHTML = '';
    elements.emptyState.classList.add('hidden');
    elements.refreshIcon.classList.add('icon-spin');
    elements.refreshBtn.disabled = true;
}

function hideLoading() {
    elements.loadingContainer.classList.add('hidden');
    elements.refreshIcon.classList.remove('icon-spin');
    elements.refreshBtn.disabled = false;
}

// Open tweet composer
window.openTweetComposer = function(updateId) {
    const update = allUpdates.find(u => u.id === updateId);
    if (!update) return;

    currentTweetData = update;
    regenerateTweetDraft();
    
    // Reveal Modal
    elements.tweetModal.classList.remove('hidden');
    elements.tweetModal.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
        elements.tweetModal.classList.add('active');
        elements.tweetTextarea.focus();
    }, 10);
};

function hideModal() {
    elements.tweetModal.classList.remove('active');
    elements.tweetModal.setAttribute('aria-hidden', 'true');
    setTimeout(() => {
        elements.tweetModal.classList.add('hidden');
    }, 300);
}

// Generate the initial tweet draft depending on current user toggles
function regenerateTweetDraft() {
    if (!currentTweetData) return;
    
    const emoji = COMPOSER_EMOJIS[currentEmojiIndex];
    const category = currentTweetData.category;
    const date = currentTweetData.date;
    const textSnippet = currentTweetData.text;
    const link = currentTweetData.link;
    const includeTags = elements.helperTags.classList.contains('active');
    
    const tags = includeTags ? ' #BigQuery #GoogleCloud' : '';
    
    // Core structure
    // 📢 BigQuery Feature (June 17, 2026): [textSnippet] [link] [tags]
    const header = `${emoji} BigQuery ${category} (${date}): `;
    const linkAndTags = `\n\nRead more: ${link}${tags}`;
    
    const availableLength = 280 - header.length - linkAndTags.length;
    
    let draftSnippet = textSnippet;
    if (textSnippet.length > availableLength) {
        // If it's too long, initial draft can be set but will trigger a warning.
        // We will keep it full to let user edit it, but they can click auto-truncate.
    }
    
    elements.tweetTextarea.value = `${header}${draftSnippet}${linkAndTags}`;
    updateTweetComposerLength();
}

// Auto truncate tweet snippet to fit X length limits
function autoTruncateTweet() {
    if (!currentTweetData) return;
    
    const emoji = COMPOSER_EMOJIS[currentEmojiIndex];
    const category = currentTweetData.category;
    const date = currentTweetData.date;
    const textSnippet = currentTweetData.text;
    const link = currentTweetData.link;
    const includeTags = elements.helperTags.classList.contains('active');
    const tags = includeTags ? ' #BigQuery #GoogleCloud' : '';
    
    const header = `${emoji} BigQuery ${category} (${date}): `;
    const linkAndTags = `\n\nRead more: ${link}${tags}`;
    
    // Total allowed for the inner snippet
    const maxSnippetLen = 280 - header.length - linkAndTags.length - 3; // -3 for '...'
    
    if (maxSnippetLen <= 0) {
        showToast('Link + metadata are too long to fit in 280 chars!', 'error');
        return;
    }
    
    let truncatedSnippet = textSnippet;
    if (textSnippet.length > maxSnippetLen) {
        truncatedSnippet = textSnippet.substring(0, maxSnippetLen) + '...';
    }
    
    elements.tweetTextarea.value = `${header}${truncatedSnippet}${linkAndTags}`;
    updateTweetComposerLength();
    showToast('Tweet auto-truncated to 280 characters', 'info');
}

// Update composer counters and SVG rings
function updateTweetComposerLength() {
    const text = elements.tweetTextarea.value;
    const length = text.length;
    const limit = 280;
    const remaining = limit - length;
    
    elements.charCounter.textContent = remaining;
    
    // Manage SVG Ring styling
    const percentUsed = Math.min((length / limit) * 100, 100);
    elements.ringProgress.setAttribute('stroke-dasharray', `${percentUsed}, 100`);
    
    // Remove all states
    elements.ringProgress.classList.remove('warn', 'error');
    elements.charCounter.classList.remove('warn', 'error');
    elements.tweetWarningBox.classList.add('hidden');
    elements.submitTweetBtn.disabled = false;
    
    if (remaining < 0) {
        elements.ringProgress.classList.add('error');
        elements.charCounter.classList.add('error');
        elements.tweetWarningBox.classList.remove('hidden');
        elements.submitTweetBtn.disabled = true;
    } else if (remaining <= 20) {
        elements.ringProgress.classList.add('warn');
        elements.charCounter.classList.add('warn');
    }
}

// Floating notification toasts
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    toast.innerHTML = `
        <span class="toast-message">${message}</span>
        <button class="toast-close">&times;</button>
    `;
    
    // Close button event
    toast.querySelector('.toast-close').addEventListener('click', () => {
        removeToast(toast);
    });
    
    elements.toastContainer.appendChild(toast);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
        removeToast(toast);
    }, 4000);
}

function removeToast(toast) {
    if (toast.parentNode) {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(15px) scale(0.95)';
        setTimeout(() => {
            if (toast.parentNode) {
                elements.toastContainer.removeChild(toast);
            }
        }, 300);
    }
}

// Helpers
function getFormattedTime() {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Helper to disable loading styles when data rendering is finished
function finishLoading() {
    hideLoading();
}

// Override show loading to hook with button disable
const originalRenderCards = renderCards;
renderCards = function() {
    originalRenderCards();
    finishLoading();
};

// Copy specific release card text to clipboard
window.copyUpdateText = function(updateId) {
    const update = allUpdates.find(u => u.id === updateId);
    if (!update) return;
    
    const textToCopy = `BigQuery ${update.category} (${update.date}):\n${update.text}\n\nRead more: ${update.link}`;
    
    navigator.clipboard.writeText(textToCopy).then(() => {
        showToast('Update content copied to clipboard!', 'success');
    }).catch(err => {
        showToast('Failed to copy text', 'error');
        console.error('Clipboard copy failed: ', err);
    });
};

// Export currently filtered updates to CSV
function exportToCSV() {
    if (filteredUpdates.length === 0) {
        showToast('No updates available to export', 'warning');
        return;
    }
    
    const headers = ['Date', 'Category', 'Update Text', 'Link'];
    
    const escapeCSV = (text) => {
        if (!text) return '""';
        const escaped = text.replace(/"/g, '""');
        return `"${escaped}"`;
    };
    
    const rows = [
        headers.join(','),
        ...filteredUpdates.map(up => [
            escapeCSV(up.date),
            escapeCSV(up.category),
            escapeCSV(up.text),
            escapeCSV(up.link)
        ].join(','))
    ];
    
    const csvString = rows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    
    const dateStr = new Date().toISOString().split('T')[0];
    link.setAttribute('download', `bigquery_releases_${dateStr}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    showToast(`Exported ${filteredUpdates.length} updates to CSV!`, 'success');
}

// Apply light or dark theme variables
function applyTheme(theme) {
    if (theme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
        if (elements.themeIconDark) elements.themeIconDark.classList.add('hidden');
        if (elements.themeIconLight) elements.themeIconLight.classList.remove('hidden');
    } else {
        document.documentElement.removeAttribute('data-theme');
        if (elements.themeIconLight) elements.themeIconLight.classList.add('hidden');
        if (elements.themeIconDark) elements.themeIconDark.classList.remove('hidden');
    }
    localStorage.setItem('theme', theme);
    currentTheme = theme;
}

// Toggle between light and dark themes
function toggleTheme() {
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme);
    showToast(`Switched to ${nextTheme} mode`, 'info');
}
