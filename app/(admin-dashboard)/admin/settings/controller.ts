// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import { AdminController, cleanMarkup } from '@/admin-ui/controller';

export default class SettingsController extends AdminController {
    async initialize() {
        await this.loadEvents();
        if (!this.lifecycle.signal.aborted) await this.initSettings();
    }

    async initSettings() {
        console.log('🔧 Initializing settings...');
        
        // Check if settings section exists
        const settingsSection = document.getElementById('settings');
        if (settingsSection) {
            console.log('✅ Settings section found in DOM');
        } else {
            console.error('❌ Settings section NOT found in DOM');
            return;
        }
        
        await this.loadSettings();
        this.setupSettingsEventListeners();
        this.updateSettingsUI();
        console.log('✅ Settings initialized successfully');
    }

    setupSettingsEventListeners() {
        console.log('🔗 Setting up settings event listeners...');
        
        // Auto status toggle
        const autoStatusToggle = document.getElementById('autoStatusToggle');
        if (autoStatusToggle) {
            console.log('✅ Auto status toggle found and configured');
            this.listen(autoStatusToggle, 'change', (e) => {
                console.log('🔄 Auto status toggle changed:', e.target.checked);
                this.toggleAutoStatus(e.target.checked);
                this.enableSaveButton(); // Enable save button when toggle changes
            });
        } else {
            console.warn('⚠️ Auto status toggle not found');
        }

        // Save settings button
        const saveSettings = document.getElementById('saveSettings');
        if (saveSettings) {
            console.log('✅ Save settings button found and configured');
            this.listen(saveSettings, 'click', () => {
                console.log('💾 Save settings button clicked');
                this.saveSettings();
            });
        } else {
            console.warn('⚠️ Save settings button not found');
        }

        // Reset settings button
        const resetSettings = document.getElementById('resetSettings');
        if (resetSettings) {
            console.log('✅ Reset settings button found and configured');
            this.listen(resetSettings, 'click', () => {
                console.log('🔄 Reset settings button clicked');
                this.resetSettings();
            });
        } else {
            console.warn('⚠️ Reset settings button not found');
        }

        // Test detection button
        const testDetection = document.getElementById('testDetection');
        if (testDetection) {
            console.log('✅ Test detection button found and configured');
            this.listen(testDetection, 'click', () => {
                console.log('🧪 Test detection button clicked');
                this.testDetection();
            });
        } else {
            console.warn('⚠️ Test detection button not found');
        }

        // Emergency disable button
        const emergencyDisable = document.getElementById('emergencyDisable');
        if (emergencyDisable) {
            console.log('✅ Emergency disable button found and configured');
            this.listen(emergencyDisable, 'click', () => {
                console.log('🚨 Emergency disable button clicked');
                this.emergencyDisable();
            });
        } else {
            console.warn('⚠️ Emergency disable button not found');
        }
        
        // Add change listeners to form controls to enable save button
        const lateGracePeriod = document.getElementById('lateGracePeriod');
        if (lateGracePeriod) {
            this.listen(lateGracePeriod, 'input', () => {
                console.log('🔄 Grace period changed');
                this.enableSaveButton();
            });
        }
        
        const updateFrequency = document.getElementById('updateFrequency');
        if (updateFrequency) {
            this.listen(updateFrequency, 'change', () => {
                console.log('🔄 Update frequency changed');
                this.enableSaveButton();
            });
        }
    }

    toggleAutoStatus(enabled) {
        console.log('🔄 Toggling auto status detection:', enabled);
        
        const lateGracePeriod = document.getElementById('lateGracePeriod');
        const updateFrequency = document.getElementById('updateFrequency');
        const saveSettings = document.getElementById('saveSettings');
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        const detectionStatus = document.getElementById('detectionStatus');

        if (enabled) {
            console.log('✅ Enabling auto status detection');
            // Enable form controls
            lateGracePeriod.disabled = false;
            updateFrequency.disabled = false;
            saveSettings.disabled = false;
            
            // Update UI
            statusIndicator.className = 'status-indicator active';
            statusIndicator.innerHTML = cleanMarkup('<i class="fas fa-toggle-on fa-3x text-success"></i>');
            statusText.textContent = 'Enabled';
            statusText.className = 'mt-2 text-success';
            detectionStatus.className = 'badge bg-success';
            detectionStatus.textContent = 'Enabled';
        } else {
            console.log('❌ Disabling auto status detection');
            // Disable form controls but keep save button enabled
            lateGracePeriod.disabled = true;
            updateFrequency.disabled = true;
            saveSettings.disabled = false; // Keep save button enabled
            
            // Update UI
            statusIndicator.className = 'status-indicator inactive';
            statusIndicator.innerHTML = cleanMarkup('<i class="fas fa-toggle-off fa-3x text-muted"></i>');
            statusText.textContent = 'Disabled';
            statusText.className = 'mt-2 text-muted';
            detectionStatus.className = 'badge bg-secondary';
            detectionStatus.textContent = 'Disabled';
        }

        // Save to localStorage
        localStorage.setItem('autoStatusEnabled', enabled);
        console.log('💾 Auto status setting saved to localStorage:', enabled);
    }

    enableSaveButton() {
        console.log('🔓 Enabling save button');
        const saveSettings = document.getElementById('saveSettings');
        if (saveSettings) {
            saveSettings.disabled = false;
            console.log('✅ Save button enabled');
        } else {
            console.warn('⚠️ Save button not found');
        }
    }

    async loadSettings() {
        console.log('📥 Loading settings from API...');
        try {
            const response = await this.request(`${this.apiBaseUrl}/settings`);
            console.log('📡 API Response status:', response.status);
            
            if (response.ok) {
                const data = await response.json();
                console.log('📋 API Response data:', data);
                
                if (data.success && data.settings) {
                    const settings = data.settings;
                    console.log('⚙️ Settings loaded:', settings);
                    
                    // Update form values
                    const toggle = document.getElementById('autoStatusToggle');
                    if (toggle) {
                        toggle.checked = settings.auto_status_detection?.value || false;
                    }
                    
                    const gracePeriod = document.getElementById('lateGracePeriod');
                    if (gracePeriod) {
                        gracePeriod.value = settings.late_grace_period?.value || 15;
                    }
                    
                    const frequency = document.getElementById('updateFrequency');
                    if (frequency) {
                        frequency.value = settings.update_frequency?.value || 'realtime';
                    }
                    
                    // Update UI based on settings
                    this.toggleAutoStatus(settings.auto_status_detection?.value || false);
                    
                    // Update last updated time
                    const lastUpdated = document.getElementById('lastUpdated');
                    if (lastUpdated && settings.last_settings_update?.value) {
                        lastUpdated.textContent = new Date(settings.last_settings_update.value).toLocaleString();
                    }
                }
            }
        } catch (error) {
            console.error('❌ Failed to load settings from API:', error);
            console.log('🔄 Falling back to localStorage...');
            // Fallback to localStorage
            const enabled = localStorage.getItem('autoStatusEnabled') === 'true';
            console.log('📦 localStorage value:', enabled);
            const toggle = document.getElementById('autoStatusToggle');
            if (toggle) {
                toggle.checked = enabled;
                console.log('✅ Toggle updated from localStorage');
            }
            this.toggleAutoStatus(enabled);
        }
    }

    async saveSettings() {
        console.log('💾 Saving settings...');
        const enabled = document.getElementById('autoStatusToggle').checked;
        const gracePeriod = document.getElementById('lateGracePeriod').value;
        const frequency = document.getElementById('updateFrequency').value;
        
        console.log('📊 Settings to save:', {
            auto_status_detection: enabled,
            late_grace_period: Number(gracePeriod),
            update_frequency: frequency
        });

        try {
            const response = await this.request(`${this.apiBaseUrl}/settings`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    settings: {
                        auto_status_detection: enabled,
                        late_grace_period: Number(gracePeriod),
                        update_frequency: frequency
                    }
                })
            });

            if (response.ok) {
                const data = await response.json();
                console.log('📡 Save API response:', data);
                
                if (data.success) {
                    console.log('✅ Settings saved successfully to API');
                    // Update last updated time
                    const lastUpdated = document.getElementById('lastUpdated');
                    if (lastUpdated) {
                        lastUpdated.textContent = new Date().toLocaleString();
                    }

                    this.showNotification('Settings saved successfully!', 'success');
                    
                    // Also save to localStorage as backup
                    localStorage.setItem('autoStatusEnabled', enabled);
                    localStorage.setItem('lateGracePeriod', gracePeriod);
                    localStorage.setItem('updateFrequency', frequency);
                    console.log('💾 Settings also saved to localStorage as backup');
                } else {
                    console.error('❌ API returned error:', data.message);
                    this.showNotification('Failed to save settings: ' + (data.message || 'Unknown error'), 'danger');
                }
            } else {
                console.error('❌ HTTP error:', response.status);
                this.showNotification('Failed to save settings: HTTP ' + response.status, 'danger');
            }
        } catch (error) {
            console.error('❌ Network error while saving settings:', error);
            this.showNotification('Failed to save settings: Network error', 'danger');
        }
    }

    resetSettings() {
        console.log('🔄 Reset settings requested');
        if (confirm('Are you sure you want to reset all settings to default values?')) {
            console.log('✅ Reset confirmed, applying default values...');
            // Reset form values
            document.getElementById('autoStatusToggle').checked = false;
            document.getElementById('lateGracePeriod').value = '15';
            document.getElementById('updateFrequency').value = 'realtime';
            
            // Reset localStorage
            localStorage.removeItem('autoStatusEnabled');
            localStorage.removeItem('lateGracePeriod');
            localStorage.removeItem('updateFrequency');
            console.log('🗑️ localStorage cleared');
            
            // Update UI
            this.toggleAutoStatus(false);
            const lastUpdated = document.getElementById('lastUpdated');
            if (lastUpdated) {
                lastUpdated.textContent = 'Never';
            }
            
            console.log('✅ Settings reset completed');
            this.showNotification('Settings reset to default values!', 'info');
        }
    }

    testDetection() {
        console.log('🧪 Test detection requested');
        this.showNotification('Testing auto status detection... This feature will be implemented in the backend.', 'info');
    }

    emergencyDisable() {
        console.log('🚨 Emergency disable requested');
        if (confirm('Are you sure you want to emergency disable auto status detection? This will immediately stop all automatic status updates.')) {
            console.log('✅ Emergency disable confirmed');
            document.getElementById('autoStatusToggle').checked = false;
            this.toggleAutoStatus(false);
            this.showNotification('Auto status detection has been emergency disabled!', 'warning');
        }
    }

    updateSettingsUI() {
        console.log('🎨 Updating settings UI...');
        // Update today's events count
        const todayEvents = document.getElementById('todayEvents');
        if (todayEvents) {
            const today = new Date().toDateString();
            const todayCount = this.events.filter(event => {
                const eventDate = new Date(event.start_time).toDateString();
                return eventDate === today;
            }).length;
            todayEvents.textContent = todayCount;
            console.log('📅 Today\'s events count updated:', todayCount);
        } else {
            console.warn('⚠️ Today events element not found');
        }
    }
}
