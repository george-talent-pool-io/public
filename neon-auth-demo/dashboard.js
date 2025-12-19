/**
 * Neon Auth Demo - Dashboard
 */

const AUTH_API_URL = 'http://localhost:3001';

let currentUser = null;

// Check authentication and load user data
async function init() {
    await checkAuth();
    await loadUserProfile();
    await loadAllUsers();
}

// Check if user is authenticated
async function checkAuth() {
    try {
        const response = await fetch(`${AUTH_API_URL}/api/user`, {
            credentials: 'include'
        });
        
        if (!response.ok) {
            // Not authenticated, redirect to login
            window.location.href = 'index.html';
            return;
        }
        
        currentUser = await response.json();
    } catch (error) {
        console.error('Auth check failed:', error);
        window.location.href = 'index.html';
    }
}

// Load current user profile
async function loadUserProfile() {
    if (!currentUser) return;
    
    const profileCard = document.getElementById('profile-card');
    
    const providerIcon = {
        'google': '🔵',
        'facebook': '🔷',
        'apple': '⚫'
    }[currentUser.provider] || '👤';
    
    profileCard.innerHTML = `
        <div class="profile-header">
            ${currentUser.picture ? 
                `<img src="${currentUser.picture}" alt="${currentUser.name}" class="profile-picture">` :
                `<div class="profile-picture-placeholder">${providerIcon}</div>`
            }
            <div class="profile-info">
                <h3>${escapeHtml(currentUser.name || 'User')}</h3>
                <p class="profile-email">${escapeHtml(currentUser.email || 'No email')}</p>
                <span class="profile-provider">${providerIcon} ${currentUser.provider}</span>
            </div>
        </div>
        <div class="profile-details">
            <div class="profile-detail">
                <span class="detail-label">First Name:</span>
                <span class="detail-value">${escapeHtml(currentUser.first_name || 'N/A')}</span>
            </div>
            <div class="profile-detail">
                <span class="detail-label">Last Name:</span>
                <span class="detail-value">${escapeHtml(currentUser.last_name || 'N/A')}</span>
            </div>
            <div class="profile-detail">
                <span class="detail-label">Account Created:</span>
                <span class="detail-value">${formatDate(currentUser.created_at)}</span>
            </div>
            <div class="profile-detail">
                <span class="detail-label">Last Login:</span>
                <span class="detail-value">${formatDate(currentUser.last_login)}</span>
            </div>
        </div>
    `;
}

// Load all users from database
async function loadAllUsers() {
    try {
        const response = await fetch(`${AUTH_API_URL}/api/users`, {
            credentials: 'include'
        });
        
        if (!response.ok) {
            throw new Error('Failed to load users');
        }
        
        const users = await response.json();
        displayUsers(users);
        document.getElementById('users-count').textContent = `(${users.length})`;
    } catch (error) {
        console.error('Error loading users:', error);
        document.getElementById('users-grid').innerHTML = `
            <div class="error">Error loading users: ${error.message}</div>
        `;
    }
}

// Display users in grid
function displayUsers(users) {
    const usersGrid = document.getElementById('users-grid');
    
    if (users.length === 0) {
        usersGrid.innerHTML = '<div class="empty-state">No users yet</div>';
        return;
    }
    
    const providerIcons = {
        'google': '🔵',
        'facebook': '🔷',
        'apple': '⚫'
    };
    
    usersGrid.innerHTML = users.map(user => {
        const icon = providerIcons[user.provider] || '👤';
        const isCurrentUser = currentUser && user.id === currentUser.id;
        
        return `
            <div class="user-card ${isCurrentUser ? 'current-user' : ''}">
                ${user.picture ? 
                    `<img src="${user.picture}" alt="${user.name}" class="user-avatar">` :
                    `<div class="user-avatar-placeholder">${icon}</div>`
                }
                <div class="user-info">
                    <h4>${escapeHtml(user.name || 'User')}</h4>
                    <p class="user-email">${escapeHtml(user.email || 'No email')}</p>
                    <span class="user-provider">${icon} ${user.provider}</span>
                    ${isCurrentUser ? '<span class="current-badge">You</span>' : ''}
                </div>
                <div class="user-meta">
                    <small>Joined: ${formatDate(user.created_at)}</small>
                </div>
            </div>
        `;
    }).join('');
}

// Logout
async function logout() {
    try {
        const response = await fetch(`${AUTH_API_URL}/auth/logout`, {
            method: 'POST',
            credentials: 'include'
        });
        
        if (response.ok) {
            window.location.href = 'index.html';
        } else {
            showNotification('Logout failed. Please try again.', 'error');
        }
    } catch (error) {
        console.error('Logout error:', error);
        showNotification('Logout error. Redirecting...', 'error');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 2000);
    }
}

// Utility functions
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function showNotification(message, type = 'info') {
    const notification = document.getElementById('notification');
    notification.textContent = message;
    notification.className = `notification ${type} show`;
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 5000);
}

// Initialize on page load
init();

