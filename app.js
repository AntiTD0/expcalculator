class ExpenseTracker {
    constructor() {
        this.notificationSettings = this.loadNotificationSettings();
        this.expenses = this.loadExpenses();
        this.init();
        this.initNotificationSettings();
        this.setupNotificationCheck();
    }

    loadNotificationSettings() {
        try {
            return JSON.parse(localStorage.getItem('notificationSettings')) || {
                enabled: false,
                time: "20:00"
            };
        } catch (e) {
            return { enabled: false, time: "20:00" };
        }
    }

    loadExpenses() {
        try {
            return JSON.parse(localStorage.getItem('expenses')) || [];
        } catch (e) {
            return [];
        }
    }

    init() {
        this.renderExpenses();
        this.updateTotals();
        
        document.getElementById('expense-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.addExpense();
        });
    }

    addExpense() {
        const form = document.getElementById('expense-form');
        const newExpense = {
            id: Date.now(),
            amount: parseFloat(form.amount.value),
            description: form.description.value,
            category: form.category.value,
            date: new Date().toISOString()
        };

        this.expenses.push(newExpense);
        this.saveToLocalStorage();
        this.renderExpenses();
        this.updateTotals();
        form.reset();
    }

    saveToLocalStorage() {
        try {
            localStorage.setItem('expenses', JSON.stringify(this.expenses));
        } catch (e) {
            console.error('Failed to save expenses:', e);
        }
    }

    renderExpenses() {
        const container = document.getElementById('expenses-list');
        container.innerHTML = this.expenses
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .map(expense => `
                <div class="expense-item ${expense.category}">
                    <span class="category-icon">${this.getCategoryIcon(expense.category)}</span>
                    <span class="amount">$${expense.amount.toFixed(2)}</span>
                    <span class="description">${expense.description || 'No description'}</span>
                    <span class="category-tag">${this.getCategoryName(expense.category)}</span>
                    <span class="date">${new Date(expense.date).toLocaleDateString()}</span>
                    <button onclick="tracker.deleteExpense(${expense.id})">🗑️</button>
                </div>
            `).join('');
    }

    getCategoryIcon(category) {
        const icons = {
            food: '🍔',
            transport: '🚗',
            bills: '💡',
            shopping: '🛍️',
            other: '❓'
        };
        return icons[category] || '💰';
    }

    getCategoryName(category) {
        const names = {
            food: 'Food',
            transport: 'Transport',
            bills: 'Bills',
            shopping: 'Shopping',
            other: 'Other'
        };
        return names[category];
    }

    deleteExpense(id) {
        this.expenses = this.expenses.filter(exp => exp.id !== id);
        this.saveToLocalStorage();
        this.renderExpenses();
        this.updateTotals();
    }

    updateTotals() {
        const today = new Date().toDateString();
        const currentMonth = new Date().getMonth();
        
        const todayTotal = this.expenses
            .filter(exp => new Date(exp.date).toDateString() === today)
            .reduce((sum, exp) => sum + exp.amount, 0);

        const monthTotal = this.expenses
            .filter(exp => new Date(exp.date).getMonth() === currentMonth)
            .reduce((sum, exp) => sum + exp.amount, 0);

        document.getElementById('today-total').textContent = `$${todayTotal.toFixed(2)}`;
        document.getElementById('month-total').textContent = `$${monthTotal.toFixed(2)}`;
    }

    initNotificationSettings() {
        document.getElementById('notification-settings').style.display = 'block';
        document.getElementById('enable-notifications').checked = this.notificationSettings.enabled;
        document.getElementById('reminder-time').value = this.notificationSettings.time;
        
        document.getElementById('save-settings').addEventListener('click', async () => {
            await this.saveNotificationSettings();
        });
        
        // Add test notification button
        document.getElementById('test-notification').addEventListener('click', async () => {
            await this.testNotification();
        });
        
        // Add test daily reminder button
        document.getElementById('test-daily-reminder').addEventListener('click', async () => {
            await this.sendDailyReminder();
        });
        
        // Update status on load
        this.updateNotificationStatus();
    }

    async saveNotificationSettings() {
        const enabled = document.getElementById('enable-notifications').checked;
        const time = document.getElementById('reminder-time').value;
        
        this.notificationSettings = { enabled, time };
        
        try {
            localStorage.setItem('notificationSettings', JSON.stringify(this.notificationSettings));
        } catch (e) {
            console.error('Failed to save notification settings:', e);
        }
        
        if (enabled) {
            const granted = await this.requestNotificationPermission();
            if (!granted) {
                document.getElementById('enable-notifications').checked = false;
                this.notificationSettings.enabled = false;
                localStorage.setItem('notificationSettings', JSON.stringify(this.notificationSettings));
                alert("Notifications were not enabled. Please allow notifications in your browser settings.");
                return;
            }
        }
        
        this.updateNotificationStatus();
        alert('Settings saved!');
    }

    async requestNotificationPermission() {
        // Check if notifications are supported
        if (!("Notification" in window)) {
            this.updateNotificationStatus("❌ This browser does not support notifications");
            return false;
        }

        // Try OneSignal first if available and ready
        if (window.oneSignalReady && window.OneSignal && window.OneSignal.Notifications) {
            try {
                console.log("Trying OneSignal permission...");
                const permission = await window.OneSignal.Notifications.requestPermission();
                console.log("OneSignal permission result:", permission);
                if (permission === true) {
                    this.updateNotificationStatus("✓ OneSignal notifications enabled");
                    return true;
                }
            } catch (error) {
                console.log("OneSignal permission failed:", error);
            }
        }

        // Fallback to native notifications
        try {
            console.log("Trying native notification permission...");
            const permission = await Notification.requestPermission();
            console.log("Native permission result:", permission);
            
            if (permission === "granted") {
                this.updateNotificationStatus("✓ Native browser notifications enabled");
                return true;
            } else {
                this.updateNotificationStatus("❌ Notification permission denied");
                return false;
            }
        } catch (error) {
            console.error("Native notification permission failed:", error);
            this.updateNotificationStatus("❌ Failed to request notification permission");
            return false;
        }
    }

    updateNotificationStatus(message) {
        const statusDiv = document.getElementById('notification-status');
        if (message) {
            statusDiv.innerHTML = message;
        } else {
            // Check current status
            if (Notification.permission === "granted") {
                statusDiv.innerHTML = "✓ Notifications are enabled";
            } else if (Notification.permission === "denied") {
                statusDiv.innerHTML = "❌ Notifications are blocked";
            } else {
                statusDiv.innerHTML = "⚠ Notifications not yet requested";
            }
        }
    }

    async testNotification() {
        console.log("Testing notification...");
        
        // Check if notifications are enabled in settings
        if (!this.notificationSettings.enabled) {
            alert("Please enable notifications first by checking the checkbox and clicking Save Settings");
            return;
        }
        
        const title = "Test Notification";
        const body = "This is a test notification from your Expense Tracker!";

        // Try OneSignal first if available (using correct API)
        if (window.oneSignalReady && window.OneSignal) {
            try {
                // Check if user is subscribed to OneSignal
                const isPushSupported = await window.OneSignal.isPushNotificationsSupported();
                console.log("OneSignal push supported:", isPushSupported);
                
                if (isPushSupported) {
                    const permission = await window.OneSignal.getNotificationPermission();
                    console.log("OneSignal permission:", permission);
                    
                    if (permission === "granted") {
                        // OneSignal v16 API - send notification via their service
                        console.log("OneSignal is ready, but we'll use native notifications for immediate testing");
                    }
                }
            } catch (error) {
                console.log("OneSignal test check failed:", error);
            }
        }

        // Use native notifications for immediate testing (more reliable)
        if (Notification.permission === "granted") {
            try {
                const notification = new Notification(title, {
                    body: body,
                    icon: "/favicon.ico",
                    tag: "expense-tracker-test",
                    requireInteraction: true // Keep notification visible longer
                });
                
                // Add click handler
                notification.onclick = function() {
                    window.focus();
                    notification.close();
                };
                
                console.log("Native test notification sent");
                alert("Test notification sent! Check your system notifications.");
                
                // Auto-close after 5 seconds
                setTimeout(() => {
                    notification.close();
                }, 5000);
                
            } catch (error) {
                console.error("Native test notification failed:", error);
                alert("Test notification failed: " + error.message);
            }
        } else if (Notification.permission === "denied") {
            alert("Notifications are blocked. Please enable them in your browser settings:\n\n1. Click the lock icon in the address bar\n2. Set notifications to 'Allow'\n3. Refresh the page and try again");
        } else {
            alert("Please click 'Save Settings' first to request notification permission");
        }
    }

    setupNotificationCheck() {
        // Check every minute if it's time for notification
        setInterval(() => {
            const now = new Date();
            console.log(`Checking notification time: ${now.getHours()}:${now.getMinutes()}, enabled: ${this.notificationSettings.enabled}, target: ${this.notificationSettings.time}`);
            
            if (this.notificationSettings.enabled && this.isNotificationTime()) {
                console.log("It's notification time! Sending daily reminder...");
                this.sendDailyReminder();
            }
        }, 60000);
        
        console.log("Notification check setup complete. Will check every minute.");
    }

    isNotificationTime() {
        const now = new Date();
        const [hours, minutes] = this.notificationSettings.time.split(':').map(Number);
        
        const isTime = (
            now.getHours() === hours && 
            now.getMinutes() === minutes &&
            now.getSeconds() < 30 // Give 30-second window
        );
        
        if (isTime) {
            console.log(`Notification time matched! Current: ${now.getHours()}:${now.getMinutes()}:${now.getSeconds()}, Target: ${hours}:${minutes}`);
        }
        
        return isTime;
    }

    async sendDailyReminder() {
        // Prevent duplicate notifications in the same minute
        const now = new Date();
        const notificationKey = `notification_sent_${now.getFullYear()}_${now.getMonth()}_${now.getDate()}_${now.getHours()}_${now.getMinutes()}`;
        
        if (localStorage.getItem(notificationKey)) {
            console.log("Notification already sent for this time slot");
            return;
        }

        try {
            const todayTotal = this.expenses
                .filter(exp => new Date(exp.date).toDateString() === new Date().toDateString())
                .reduce((sum, exp) => sum + exp.amount, 0);
            
            const title = "Daily Expense Reminder";
            const body = todayTotal > 0 
                ? `You've spent ${todayTotal.toFixed(2)} today` 
                : "Don't forget to log your expenses today!";

            let notificationSent = false;

            // For daily reminders, use native notifications (more reliable)
            if (Notification.permission === "granted") {
                try {
                    const notification = new Notification(title, {
                        body: body,
                        icon: "/favicon.ico",
                        tag: "daily-expense-reminder",
                        requireInteraction: false
                    });
                    
                    // Add click handler to focus the app
                    notification.onclick = function() {
                        window.focus();
                        notification.close();
                    };
                    
                    console.log("Daily reminder notification sent:", body);
                    notificationSent = true;
                    
                    // Auto-close after 10 seconds
                    setTimeout(() => {
                        notification.close();
                    }, 10000);
                    
                } catch (error) {
                    console.error("Native notification failed:", error);
                }
            } else {
                console.log("Could not send notification - permission:", Notification.permission);
            }

            // Mark notification as sent for this time slot
            if (notificationSent) {
                localStorage.setItem(notificationKey, "true");
                // Clean up old notification markers (keep only last 24 hours)
                this.cleanupNotificationMarkers();
            }

        } catch (error) {
            console.error("Daily reminder notification failed:", error);
        }
    }

    cleanupNotificationMarkers() {
        const now = Date.now();
        const oneDayAgo = now - (24 * 60 * 60 * 1000);
        
        Object.keys(localStorage).forEach(key => {
            if (key.startsWith('notification_sent_')) {
                // Extract timestamp from key and remove if older than 24 hours
                const parts = key.split('_');
                if (parts.length >= 6) {
                    const year = parseInt(parts[2]);
                    const month = parseInt(parts[3]);
                    const date = parseInt(parts[4]);
                    const hour = parseInt(parts[5]);
                    const minute = parseInt(parts[6]) || 0;
                    
                    const keyTime = new Date(year, month, date, hour, minute).getTime();
                    if (keyTime < oneDayAgo) {
                        localStorage.removeItem(key);
                    }
                }
            }
        });
    }
}

const tracker = new ExpenseTracker();