/**
 * Neon Database Demo - Frontend
 * 
 * A simple frontend that connects to the Neon backend API
 */

const API_URL = 'http://localhost:3000/api';
const HEALTH_URL = 'http://localhost:3000/health';

const elements = {
    connectionStatus: document.getElementById('connection-status'),
    statusText: document.getElementById('status-text'),
    itemForm: document.getElementById('item-form'),
    itemTitle: document.getElementById('item-title'),
    itemDescription: document.getElementById('item-description'),
    itemsList: document.getElementById('items-list'),
    itemsCount: document.getElementById('items-count'),
};

// Check database connection
async function checkConnection() {
    try {
        const response = await fetch(HEALTH_URL);
        const data = await response.json();
        
        if (data.status === 'healthy') {
            elements.connectionStatus.classList.add('connected');
            elements.statusText.textContent = 'Connected to Neon';
            return true;
        } else {
            throw new Error('Database not healthy');
        }
    } catch (error) {
        elements.connectionStatus.classList.add('disconnected');
        elements.statusText.textContent = 'Not connected - Make sure the backend server is running';
        return false;
    }
}

// Load all items from the database
async function loadItems() {
    try {
        const response = await fetch(`${API_URL}/items`);
        if (!response.ok) throw new Error('Failed to fetch items');
        
        const items = await response.json();
        displayItems(items);
        elements.itemsCount.textContent = `(${items.length})`;
    } catch (error) {
        console.error('Error loading items:', error);
        elements.itemsList.innerHTML = `
            <div class="error">
                Error loading items: ${error.message}
            </div>
        `;
    }
}

// Display items in the UI
function displayItems(items) {
    if (items.length === 0) {
        elements.itemsList.innerHTML = `
            <div class="empty-state">
                No items yet. Add your first item above!
            </div>
        `;
        return;
    }

    elements.itemsList.innerHTML = items.map(item => `
        <div class="item-card" data-id="${item.id}">
            <div class="item-header">
                <h3 class="item-title">${escapeHtml(item.title)}</h3>
                <button class="delete-btn" onclick="deleteItem(${item.id})" title="Delete item">
                    ×
                </button>
            </div>
            ${item.description ? `
                <p class="item-description">${escapeHtml(item.description)}</p>
            ` : ''}
            <div class="item-meta">
                <span class="item-date">Created: ${formatDate(item.created_at)}</span>
            </div>
        </div>
    `).join('');
}

// Add a new item
async function addItem(title, description) {
    try {
        const response = await fetch(`${API_URL}/items`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ title, description }),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to add item');
        }

        const newItem = await response.json();
        elements.itemForm.reset();
        await loadItems();
        
        // Show success feedback
        showNotification('Item added successfully!', 'success');
    } catch (error) {
        console.error('Error adding item:', error);
        showNotification(`Error: ${error.message}`, 'error');
    }
}

// Delete an item
async function deleteItem(id) {
    if (!confirm('Are you sure you want to delete this item?')) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/items/${id}`, {
            method: 'DELETE',
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to delete item');
        }

        await loadItems();
        showNotification('Item deleted successfully!', 'success');
    } catch (error) {
        console.error('Error deleting item:', error);
        showNotification(`Error: ${error.message}`, 'error');
    }
}

// Utility functions
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString();
}

function showNotification(message, type = 'info') {
    // Simple notification - you could enhance this with a toast library
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.classList.add('show');
    }, 10);

    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Event listeners
elements.itemForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const title = elements.itemTitle.value.trim();
    const description = elements.itemDescription.value.trim();
    
    if (!title) {
        showNotification('Please enter a title', 'error');
        return;
    }
    
    await addItem(title, description);
});

// Make deleteItem available globally for onclick handlers
window.deleteItem = deleteItem;

// Initialize
async function init() {
    await checkConnection();
    await loadItems();
    
    // Refresh items every 5 seconds (optional)
    // setInterval(loadItems, 5000);
}

// Start the app
init();

