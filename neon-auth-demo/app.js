/**
 * Neon Auth Demo - Login Page
 */

const AUTH_API_URL = 'http://localhost:3001';

// Check if user is already logged in
async function checkAuth() {
    try {
        const response = await fetch(`${AUTH_API_URL}/api/user`, {
            credentials: 'include'
        });
        
        if (response.ok) {
            // Already logged in, redirect to dashboard
            window.location.href = 'dashboard.html';
        }
    } catch (error) {
        // Not logged in, stay on login page
        console.log('Not authenticated');
    }
}

// Login functions
function loginWithGoogle() {
    window.location.href = `${AUTH_API_URL}/auth/google`;
}

function loginWithFacebook() {
    window.location.href = `${AUTH_API_URL}/auth/facebook`;
}

function loginWithApple() {
    window.location.href = `${AUTH_API_URL}/auth/apple`;
}

// Check URL for errors
function checkForErrors() {
    const urlParams = new URLSearchParams(window.location.search);
    const error = urlParams.get('error');
    
    if (error) {
        showNotification(`Authentication failed with ${error}. Please try again.`, 'error');
        // Clean URL
        window.history.replaceState({}, document.title, window.location.pathname);
    }
}

// Show notification
function showNotification(message, type = 'info') {
    const notification = document.getElementById('notification');
    notification.textContent = message;
    notification.className = `notification ${type} show`;
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 5000);
}

// Initialize
checkAuth();
checkForErrors();

