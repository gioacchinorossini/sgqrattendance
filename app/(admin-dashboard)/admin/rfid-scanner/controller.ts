// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import { AdminController, cleanMarkup } from '@/admin-ui/controller';

export default class RfidScannerController extends AdminController {
    async initialize() {
        this.onActions({
            dismissRFIDDuplicateMessage: id => this.dismissRFIDDuplicateMessage(id),
        });
        await this.initRFIDScanner();
        if (!this.lifecycle.signal.aborted) await this.populateRFIDScannerEventSelects();
    }

    onDispose() {
        this.rfidScannerState?.controller?.abort();
    }

    async initRFIDScanner() {
        console.log('📱 Initializing RFID Scanner...');
        
        // Check NFC availability
        await this.checkNFCAvailability();
        if (this.lifecycle.signal.aborted) return;
        
        // Setup event listeners
        this.setupRFIDScannerEventListeners();
        
        // Initialize scanner state
        this.rfidScannerState = {
            isActive: false,
            reader: null,
            recentScans: [],
            isCheckoutEnabled: false,
            recentlyScannedTags: new Set(),
            isScanCooldown: false,
            cooldownSeconds: 2,
            cooldownTimer: null,
            showingDuplicateMessage: false,
            showingSuccessMessage: false,
            successStudentName: null,
            successAction: null,
            selectedEvent: null,
            isOfflineMode: false,
            nfcAvailable: false
        };
        
        // Start periodic cleanup of recently scanned tags (every 60 seconds)
        this.setInterval(() => {
            this.cleanupRecentlyScannedRFIDTags();
        }, 60000);
        
        console.log('✅ RFID Scanner initialized');
    }

    async checkNFCAvailability() {
        console.log('🔍 Checking NFC availability...');
        const statusDiv = document.getElementById('nfcAvailabilityStatus');
        
        if (!('NDEFReader' in window)) {
            if (statusDiv) {
                statusDiv.innerHTML = cleanMarkup(`
                    <div class="alert alert-warning">
                        <i class="fas fa-exclamation-triangle"></i>
                        <strong>NFC Not Supported</strong><br>
                        <small>Your browser does not support Web NFC API. Please use Chrome/Edge on Android or Chrome OS.</small>
                    </div>
                `);
            }
            this.rfidScannerState = this.rfidScannerState || {};
            this.rfidScannerState.nfcAvailable = false;
            return false;
        }
        
        // Check if we're on HTTPS or localhost
        const isSecure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
        
        if (!isSecure) {
            if (statusDiv) {
                statusDiv.innerHTML = cleanMarkup(`
                    <div class="alert alert-warning">
                        <i class="fas fa-exclamation-triangle"></i>
                        <strong>HTTPS Required</strong><br>
                        <small>Web NFC requires HTTPS or localhost. Please access via HTTPS.</small>
                    </div>
                `);
            }
            this.rfidScannerState = this.rfidScannerState || {};
            this.rfidScannerState.nfcAvailable = false;
            return false;
        }
        
        if (statusDiv) {
            statusDiv.innerHTML = cleanMarkup(`
                <div class="alert alert-success">
                    <i class="fas fa-check-circle"></i>
                    <strong>NFC Available</strong><br>
                    <small>Ready to scan RFID/NFC tags</small>
                </div>
            `);
        }
        this.rfidScannerState = this.rfidScannerState || {};
        this.rfidScannerState.nfcAvailable = true;
        return true;
    }

    async populateRFIDScannerEventSelects() {
        console.log('📋 Populating RFID Scanner event selects...');
        
        try {
            const response = await this.request(`${this.apiBaseUrl}/events/list`);
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    const events = (data.events || []).filter(event => event.attendance_mode !== 'event_qr');
                    
                    // Populate RFID scanner event select
                    const rfidEventSelect = document.getElementById('rfidScannerEventSelect');
                    const rfidManualEventSelect = document.getElementById('rfidManualEventSelect');
                    
                    if (rfidEventSelect) {
                        rfidEventSelect.innerHTML = cleanMarkup('<option value="">Choose an event...</option>');
                        events.forEach(event => {
                            const option = document.createElement('option');
                            option.value = event.id;
                            option.textContent = `${event.title} - ${new Date(event.start_time).toLocaleDateString()}`;
                            rfidEventSelect.appendChild(option);
                        });
                    }
                    
                    if (rfidManualEventSelect) {
                        rfidManualEventSelect.innerHTML = cleanMarkup('<option value="">Select event...</option>');
                        events.forEach(event => {
                            const option = document.createElement('option');
                            option.value = event.id;
                            option.textContent = `${event.title} - ${new Date(event.start_time).toLocaleDateString()}`;
                            rfidManualEventSelect.appendChild(option);
                        });
                    }
                    
                    console.log('✅ RFID Scanner event selects populated');
                }
            }
        } catch (error) {
            if (this.lifecycle.signal.aborted) return;
            console.error('❌ Error populating RFID Scanner event selects:', error);
        }
    }

    setupRFIDScannerEventListeners() {
        console.log('🎧 Setting up RFID Scanner event listeners...');
        
        // Toggle scanner button
        const toggleBtn = document.getElementById('toggleRFIDScannerBtn');
        if (toggleBtn) {
            this.listen(toggleBtn, 'click', () => this.toggleRFIDScanner());
        }
        
        // Manual entry form
        const manualForm = document.getElementById('rfidManualEntryForm');
        if (manualForm) {
            this.listen(manualForm, 'submit', (e) => this.handleRFIDManualEntry(e));
        }
        
        // Event selection change
        const eventSelect = document.getElementById('rfidScannerEventSelect');
        if (eventSelect) {
            this.listen(eventSelect, 'change', () => this.onRFIDEventSelectionChange());
        }
        
        // Enhanced mode toggles
        const checkoutModeToggle = document.getElementById('rfidCheckoutModeToggle');
        if (checkoutModeToggle) {
            this.listen(checkoutModeToggle, 'change', (e) => this.toggleRFIDCheckoutMode(e.target.checked));
        }
        
        const offlineModeToggle = document.getElementById('rfidOfflineModeToggle');
        if (offlineModeToggle) {
            this.listen(offlineModeToggle, 'change', (e) => this.toggleRFIDOfflineMode(e.target.checked));
        }
        
        console.log('✅ RFID Scanner event listeners setup complete');
    }

    async toggleRFIDScanner() {
        console.log('🔄 Toggling RFID scanner...');
        
        if (this.rfidScannerState && this.rfidScannerState.isActive) {
            await this.stopRFIDScanner();
        } else {
            await this.startRFIDScanner();
        }
    }

    async startRFIDScanner() {
        console.log('🚀 Starting RFID Scanner...');
        
        if (!this.rfidScannerState || !this.rfidScannerState.nfcAvailable) {
            this.showNotification('NFC is not available on this device/browser', 'warning');
            return;
        }
        
        const selectedEvent = document.getElementById('rfidScannerEventSelect').value;
        if (!selectedEvent && (!this.rfidScannerState || !this.rfidScannerState.isOfflineMode)) {
            this.showNotification('Please select an event first!', 'warning');
            return;
        }
        
        try {
            const reader = new NDEFReader();
            this.rfidScannerState.reader = reader;
            this.rfidScannerState.isActive = true;
            
            // Update UI
            this.updateRFIDScannerUI();
            
            // Start scanning
            const controller = new AbortController();
            this.rfidScannerState.controller = controller;
            await reader.scan({ signal: AbortSignal.any([controller.signal, this.lifecycle.signal]) });
            if (controller.signal.aborted || this.lifecycle.signal.aborted) return;
            
            reader.addEventListener('reading', (event) => {
                this.handleRFIDTagRead(event);
            });
            
            reader.addEventListener('readingerror', (error) => {
                console.error('❌ RFID reading error:', error);
                this.showNotification('Error reading RFID tag: ' + error.message, 'danger');
            });
            
            console.log('✅ RFID Scanner started successfully');
            this.showNotification('RFID Scanner started! Hold device near tag', 'success');
            
            // Update info
            const infoDiv = document.getElementById('rfidScannerInfo');
            const infoText = document.getElementById('rfidScannerInfoText');
            if (infoDiv && infoText) {
                infoDiv.style.display = 'block';
                infoText.textContent = 'Hold device near RFID/NFC tag...';
            }
            
        } catch (error) {
            console.error('❌ Error starting RFID scanner:', error);
            this.showNotification('Failed to start scanner: ' + error.message, 'danger');
            if (this.rfidScannerState) {
                this.rfidScannerState.isActive = false;
            }
            this.updateRFIDScannerUI();
        }
    }

    async stopRFIDScanner() {
        console.log('🛑 Stopping RFID Scanner...');
        
        if (this.rfidScannerState && this.rfidScannerState.reader) {
            // NDEFReader doesn't have a stop method, but we can just stop listening
            this.rfidScannerState.reader = null;
        }
        
        if (this.rfidScannerState && this.rfidScannerState.cooldownTimer) {
            clearInterval(this.rfidScannerState.cooldownTimer);
            this.rfidScannerState.cooldownTimer = null;
        }
        
        if (this.rfidScannerState) {
            this.rfidScannerState.isActive = false;
        }
        
        // Reset UI
        this.updateRFIDScannerUI();
        
        // Hide info
        const infoDiv = document.getElementById('rfidScannerInfo');
        if (infoDiv) {
            infoDiv.style.display = 'none';
        }
        
        console.log('✅ RFID Scanner stopped');
        this.showNotification('RFID Scanner stopped', 'info');
    }

    async handleRFIDTagRead(event) {
        if (!this.rfidScannerState || this.rfidScannerState.isScanCooldown) {
            return;
        }
        
        console.log('🔵 RFID Tag detected:', event);
        
        try {
            let tagData = null;
            
            // Try to read NDEF message
            if (event.message && event.message.records && event.message.records.length > 0) {
                const record = event.message.records[0];
                
                if (record.recordType === 'text') {
                    // Text record - decode as UTF-8
                    const decoder = new TextDecoder();
                    tagData = decoder.decode(record.data);
                } else if (record.recordType === 'mime' && record.mediaType === 'text/plain') {
                    const decoder = new TextDecoder();
                    tagData = decoder.decode(record.data);
                }
            }
            
            // Fallback: Use tag ID if no NDEF data
            if (!tagData && event.serialNumber) {
                // Convert serial number to hex string
                tagData = Array.from(new Uint8Array(event.serialNumber))
                    .map(b => b.toString(16).padStart(2, '0'))
                    .join(':');
            }
            
            if (!tagData) {
                console.warn('⚠️ Could not extract data from RFID tag');
                this.showNotification('Could not read tag data', 'warning');
                return;
            }
            
            console.log('📋 Tag Data:', tagData);
            
            // Check for duplicate tag
            if (this.rfidScannerState.recentlyScannedTags.has(tagData)) {
                console.log('🔄 Duplicate tag detected');
                this.showRFIDDuplicateMessage();
                return;
            }
            
            // Clear duplicate message if showing
            if (this.rfidScannerState.showingDuplicateMessage) {
                this.rfidScannerState.showingDuplicateMessage = false;
                const overlay = document.getElementById('rfidDuplicateMessageOverlay');
                if (overlay) overlay.style.display = 'none';
            }
            
            // Add to recently scanned tags
            this.rfidScannerState.recentlyScannedTags.add(tagData);
            
            // Process tag data
            await this.processRFIDTagData(tagData);
            
        } catch (error) {
            console.error('❌ Error processing RFID tag:', error);
            this.showNotification('Error processing tag: ' + error.message, 'danger');
        }
    }

    async processRFIDTagData(tagData) {
        console.log('📋 Processing RFID tag data:', tagData);
        
        let eventId;
        let studentId;
        
        try {
            // Try to decode as base64 JSON first
            const decoded = atob(tagData);
            const payload = JSON.parse(decoded);
            
            if (payload.eventId && payload.studentId) {
                // Traditional format - both present
                eventId = payload.eventId.toString();
                studentId = payload.studentId.toString();
            } else if (payload.studentId) {
                // Offline format - only studentId
                studentId = payload.studentId.toString();
                
                if (this.rfidScannerState.isOfflineMode) {
                    if (!this.rfidScannerState.selectedEvent) {
                        const selectedEventId = document.getElementById('rfidScannerEventSelect').value;
                        if (!selectedEventId) {
                            this.showNotification('No event selected for offline mode!', 'warning');
                            return;
                        }
                        eventId = selectedEventId;
                    } else {
                        eventId = this.rfidScannerState.selectedEvent;
                    }
                } else {
                    const selectedEventId = document.getElementById('rfidScannerEventSelect').value;
                    if (!selectedEventId) {
                        this.showNotification('No event selected!', 'warning');
                        return;
                    }
                    eventId = selectedEventId;
                }
            } else {
                throw new Error('Invalid payload format');
            }
        } catch (e) {
            // If not JSON, treat as plain student ID
            console.log('⚠️ Not JSON format, treating as plain student ID');
            studentId = tagData;
            
            if (this.rfidScannerState.isOfflineMode) {
                const selectedEventId = document.getElementById('rfidScannerEventSelect').value;
                if (!selectedEventId) {
                    this.showNotification('No event selected for offline mode!', 'warning');
                    return;
                }
                eventId = selectedEventId;
            } else {
                const selectedEventId = document.getElementById('rfidScannerEventSelect').value;
                if (!selectedEventId) {
                    this.showNotification('No event selected!', 'warning');
                    return;
                }
                eventId = selectedEventId;
            }
        }
        
        // Get current attendance status
        const currentStatus = await this.getCurrentRFIDAttendanceStatus(eventId, studentId);
        
        // Check if checkout is enabled and validate student status
        if (this.rfidScannerState.isCheckoutEnabled) {
            if (currentStatus === 'not_checked_in') {
                this.showNotification('Student not checked in - cannot check out', 'warning');
                return;
            } else if (currentStatus === 'checked_out') {
                this.showNotification('Student already checked out', 'info');
                return;
            }
        } else {
            // Check-in mode
            if (currentStatus === 'checked_in') {
                this.showNotification('Student already checked in', 'info');
                return;
            }
        }
        
        // Prepare QR code data for API
        let qrCodeDataToSend;
        if (this.rfidScannerState.isOfflineMode) {
            const offlinePayload = JSON.stringify({ studentId: studentId });
            qrCodeDataToSend = btoa(offlinePayload);
        } else {
            qrCodeDataToSend = btoa(JSON.stringify({ eventId: String(eventId), studentId: String(studentId) }));
        }
        
        // Send to API
        await this.markAttendanceFromRFID(eventId, studentId, qrCodeDataToSend);
    }

    async getCurrentRFIDAttendanceStatus(eventId, studentId) {
        try {
            const response = await this.request(`${this.apiBaseUrl}/attendance/list_by_event?eventId=${eventId}`);
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.attendances) {
                    const attendance = data.attendances.find(a => 
                        a.studentId === studentId || a.user_id === studentId
                    );
                    
                    if (attendance) {
                        if (attendance.checkOutTime) return 'checked_out';
                        if (attendance.checkInTime) return 'checked_in';
                    }
                }
            }
        } catch (error) {
            console.error('Error checking attendance status:', error);
        }
        return 'not_checked_in';
    }

    async markAttendanceFromRFID(eventId, studentId, qrCodeData) {
        try {
            const requestBody = {
                qrCodeData: qrCodeData,
                eventId: parseInt(eventId) || eventId,
                studentId: parseInt(studentId) || studentId,
            };
            
            console.log('📡 Sending RFID attendance request:', requestBody);
            
            const response = await this.request(`${this.apiBaseUrl}/attendance/mark`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody)
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    const action = data.action || 'check_in';
                    const attendance = data.attendance;
                    const studentName = attendance.studentName || 'Student';
                    
                    // Add to recent scans
                    this.addToRFIDRecentScans({
                        studentId: studentId,
                        studentName: studentName,
                        eventId: eventId,
                        status: 'success',
                        message: action === 'check_in' ? 'Checked in' : 'Checked out',
                        timestamp: new Date()
                    });
                    
                    // Show success message
                    this.showRFIDSuccessMessage(studentName, action);
                    
                    // Start cooldown
                    this.startRFIDScanCooldown();
                    
                    this.showNotification(`${studentName} ${action === 'check_in' ? 'checked in' : 'checked out'} successfully!`, 'success');
                } else {
                    this.showNotification(data.message || 'Failed to mark attendance', 'danger');
                }
            } else {
                const errorData = await response.json().catch(() => ({}));
                this.showNotification(errorData.message || 'Failed to mark attendance', 'danger');
            }
        } catch (error) {
            console.error('❌ Error marking attendance:', error);
            this.showNotification('Error marking attendance: ' + error.message, 'danger');
        }
    }

    addToRFIDRecentScans(scan) {
        if (!this.rfidScannerState) return;
        this.rfidScannerState.recentScans.unshift(scan);
        if (this.rfidScannerState.recentScans.length > 10) {
            this.rfidScannerState.recentScans.pop();
        }
        this.updateRFIDRecentScansList();
    }

    updateRFIDRecentScansList() {
        const listDiv = document.getElementById('rfidRecentScansList');
        if (!listDiv || !this.rfidScannerState) return;
        
        if (this.rfidScannerState.recentScans.length === 0) {
            listDiv.innerHTML = cleanMarkup('<div class="text-center text-muted"><i class="fas fa-info-circle"></i> No scans yet</div>');
            return;
        }
        
        listDiv.innerHTML = cleanMarkup(this.rfidScannerState.recentScans.map(scan => {
            const statusClass = scan.status === 'success' ? 'success' : scan.status === 'warning' ? 'warning' : 'danger';
            const time = new Date(scan.timestamp).toLocaleTimeString();
            return `
                <div class="d-flex justify-content-between align-items-center mb-2 p-2 border rounded">
                    <div>
                        <strong>${scan.studentName}</strong><br>
                        <small class="text-muted">${scan.message}</small>
                    </div>
                    <div class="text-end">
                        <span class="badge bg-${statusClass}">${scan.status}</span><br>
                        <small class="text-muted">${time}</small>
                    </div>
                </div>
            `;
        }).join(''));
    }

    showRFIDDuplicateMessage() {
        if (!this.rfidScannerState || this.rfidScannerState.isScanCooldown) return;
        if (this.rfidScannerState.showingDuplicateMessage) return;
        
        this.rfidScannerState.showingDuplicateMessage = true;
        const overlay = document.getElementById('rfidDuplicateMessageOverlay');
        if (overlay) overlay.style.display = 'block';
    }

    dismissRFIDDuplicateMessage() {
        if (!this.rfidScannerState) return;
        this.rfidScannerState.showingDuplicateMessage = false;
        const overlay = document.getElementById('rfidDuplicateMessageOverlay');
        if (overlay) overlay.style.display = 'none';
    }

    showRFIDSuccessMessage(studentName, action) {
        if (!this.rfidScannerState) return;
        this.rfidScannerState.showingSuccessMessage = true;
        this.rfidScannerState.successStudentName = studentName;
        this.rfidScannerState.successAction = action;
        
        const overlay = document.getElementById('rfidSuccessMessageOverlay');
        const icon = document.getElementById('rfidSuccessIcon');
        const title = document.getElementById('rfidSuccessTitle');
        const name = document.getElementById('rfidSuccessStudentName');
        
        if (overlay) overlay.style.display = 'block';
        if (icon) {
            icon.className = action === 'check_in' 
                ? 'fas fa-check-circle fa-3x text-success mb-3'
                : 'fas fa-sign-out-alt fa-3x text-primary mb-3';
        }
        if (title) title.textContent = action === 'check_in' ? 'CHECKED IN' : 'CHECKED OUT';
        if (name) name.textContent = studentName;
    }

    startRFIDScanCooldown() {
        if (!this.rfidScannerState) return;
        this.rfidScannerState.isScanCooldown = true;
        this.rfidScannerState.cooldownSeconds = this.rfidScannerState.cooldownSeconds || 2;
        
        const cooldownSpan = document.getElementById('rfidCooldownSeconds');
        if (cooldownSpan) cooldownSpan.textContent = this.rfidScannerState.cooldownSeconds;
        
        this.rfidScannerState.cooldownTimer = this.setInterval(() => {
            this.rfidScannerState.cooldownSeconds--;
            
            if (cooldownSpan) cooldownSpan.textContent = this.rfidScannerState.cooldownSeconds;
            
            if (this.rfidScannerState.cooldownSeconds <= 0) {
                clearInterval(this.rfidScannerState.cooldownTimer);
                this.rfidScannerState.cooldownTimer = null;
                this.rfidScannerState.isScanCooldown = false;
                this.rfidScannerState.cooldownSeconds = 2;
                this.rfidScannerState.showingSuccessMessage = false;
                
                const overlay = document.getElementById('rfidSuccessMessageOverlay');
                if (overlay) overlay.style.display = 'none';
            }
        }, 1000);
    }

    cleanupRecentlyScannedRFIDTags() {
        if (this.rfidScannerState) {
            this.rfidScannerState.recentlyScannedTags.clear();
        }
    }

    toggleRFIDCheckoutMode(enabled) {
        if (!this.rfidScannerState) return;
        this.rfidScannerState.isCheckoutEnabled = enabled;
        this.rfidScannerState.recentlyScannedTags.clear();
        this.showNotification(enabled ? 'Checkout mode ENABLED' : 'Checkout mode DISABLED', enabled ? 'success' : 'info');
    }

    toggleRFIDOfflineMode(enabled) {
        if (!this.rfidScannerState) return;
        this.rfidScannerState.isOfflineMode = enabled;
        this.rfidScannerState.recentlyScannedTags.clear();
        this.showNotification(enabled ? 'Offline mode ENABLED' : 'Offline mode DISABLED', enabled ? 'success' : 'info');
    }

    onRFIDEventSelectionChange() {
        const selectedEvent = document.getElementById('rfidScannerEventSelect').value;
        if (this.rfidScannerState && selectedEvent) {
            this.rfidScannerState.selectedEvent = selectedEvent;
            this.rfidScannerState.recentlyScannedTags.clear();
        }
    }

    async handleRFIDManualEntry(e) {
        e.preventDefault();
        
        const studentId = document.getElementById('rfidManualStudentId').value.trim();
        const eventId = document.getElementById('rfidManualEventSelect').value;
        
        if (!studentId || !eventId) {
            this.showNotification('Please fill in all fields', 'warning');
            return;
        }
        
        // Create QR code data
        const payload = JSON.stringify({ studentId: studentId });
        const qrCodeData = btoa(payload);
        
        await this.markAttendanceFromRFID(eventId, studentId, qrCodeData);
        
        // Clear form
        document.getElementById('rfidManualStudentId').value = '';
    }

    updateRFIDScannerUI() {
        const statusBadge = document.getElementById('rfidScannerStatus');
        const toggleBtn = document.getElementById('toggleRFIDScannerBtn');
        
        const isActive = this.rfidScannerState && this.rfidScannerState.isActive;
        
        if (statusBadge) {
            statusBadge.textContent = isActive ? 'Active' : 'Inactive';
            statusBadge.className = isActive ? 'badge bg-success me-2' : 'badge bg-secondary me-2';
        }
        
        if (toggleBtn) {
            toggleBtn.innerHTML = cleanMarkup(isActive 
                ? '<i class="fas fa-stop"></i> Stop Scanner'
                : '<i class="fas fa-play"></i> Start Scanner');
            toggleBtn.className = isActive 
                ? 'btn btn-sm btn-outline-danger'
                : 'btn btn-sm btn-outline-primary';
        }
    }
}
