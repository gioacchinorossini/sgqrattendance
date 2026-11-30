// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import { AdminController, cleanMarkup } from '@/admin-ui/controller';

export default class QrScannerController extends AdminController {
    async initialize() {
        this.onActions({
            dismissDuplicateMessage: id => this.dismissDuplicateMessage(id),
        });
        await this.initQRScanner();
        if (!this.lifecycle.signal.aborted) await this.populateQRScannerEventSelects();
    }

    onDispose() {
        this.scannerState?.stream?.getTracks().forEach(track => track.stop());
    }

    async initQRScanner() {
        console.log('📱 Initializing QR Scanner...');
        
        // Setup event listeners
        this.setupQRScannerEventListeners();
        
            // Initialize scanner state
    this.scannerState = {
        isActive: false,
        stream: null,
        videoElement: null,
        canvasElement: null,
        scanInterval: null,
        recentScans: [],
        // Enhanced features from mobile app
        isCheckoutEnabled: false,
        recentlyScannedQRCodes: new Set(),
        isScanCooldown: false,
        cooldownSeconds: 2,
        cooldownTimer: null,
        showingDuplicateMessage: false,
        showingSuccessMessage: false,
        successStudentName: null,
        successAction: null,
        selectedEvent: null,
        isOfflineMode: false
    };
        
        // Start periodic cleanup of recently scanned codes (every 60 seconds)
        this.setInterval(() => {
            this.cleanupRecentlyScannedCodes();
        }, 60000);
        
        console.log('✅ QR Scanner initialized');
    }

    async populateQRScannerEventSelects() {
        console.log('📋 Populating QR Scanner event selects...');
        
        try {
            const response = await this.request(`${this.apiBaseUrl}/events/list`);
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    const events = (data.events || []).filter(event => event.attendance_mode !== 'event_qr');
                    
                    // Populate QR scanner event select
                    const qrEventSelect = document.getElementById('qrScannerEventSelect');
                    const manualEventSelect = document.getElementById('manualEventSelect');
                    
                    if (qrEventSelect) {
                        qrEventSelect.innerHTML = cleanMarkup('<option value="">Choose an event...</option>');
                        events.forEach(event => {
                            const option = document.createElement('option');
                            option.value = event.id;
                            option.textContent = `${event.title} - ${new Date(event.start_time).toLocaleDateString()}`;
                            qrEventSelect.appendChild(option);
                        });
                    }
                    
                    if (manualEventSelect) {
                        manualEventSelect.innerHTML = cleanMarkup('<option value="">Select event...</option>');
                        events.forEach(event => {
                            const option = document.createElement('option');
                            option.value = event.id;
                            option.textContent = `${event.title} - ${new Date(event.start_time).toLocaleDateString()}`;
                            manualEventSelect.appendChild(option);
                        });
                    }
                    
                    console.log('✅ QR Scanner event selects populated');
                }
            }
        } catch (error) {
            if (this.lifecycle.signal.aborted) return;
            console.error('❌ Error populating QR Scanner event selects:', error);
        }
    }

    setupQRScannerEventListeners() {
        console.log('🎧 Setting up QR Scanner event listeners...');
        
        // Toggle scanner button
        const toggleBtn = document.getElementById('toggleScannerBtn');
        if (toggleBtn) {
            this.listen(toggleBtn, 'click', () => this.toggleScanner());
        }
        
        // Manual entry form
        const manualForm = document.getElementById('manualEntryForm');
        if (manualForm) {
            this.listen(manualForm, 'submit', (e) => this.handleManualEntry(e));
        }
        
        // Event selection change
        const eventSelect = document.getElementById('qrScannerEventSelect');
        if (eventSelect) {
            this.listen(eventSelect, 'change', () => this.onEventSelectionChange());
        }
        
        // Test QR generation
        const generateTestQRBtn = document.getElementById('generateTestQRBtn');
        if (generateTestQRBtn) {
            this.listen(generateTestQRBtn, 'click', () => this.generateTestQRCode());
        }
        
        // Enhanced mode toggles
        const checkoutModeToggle = document.getElementById('checkoutModeToggle');
        if (checkoutModeToggle) {
            this.listen(checkoutModeToggle, 'change', (e) => this.toggleCheckoutMode(e.target.checked));
        }
        
        const offlineModeToggle = document.getElementById('offlineModeToggle');
        if (offlineModeToggle) {
            this.listen(offlineModeToggle, 'change', (e) => this.toggleOfflineMode(e.target.checked));
        }
        
        console.log('✅ QR Scanner event listeners setup complete');
    }

    async toggleScanner() {
        console.log('🔄 Toggling scanner...');
        
        if (this.scannerState.isActive) {
            await this.stopScanner();
        } else {
            await this.startScanner();
        }
    }

    async startScanner() {
        console.log('🚀 Starting QR Scanner...');
        
        const selectedEvent = document.getElementById('qrScannerEventSelect').value;
        if (!selectedEvent) {
            this.showNotification('Please select an event first!', 'warning');
            return;
        }
        
        if (this.scannerState.isStarting) return;
        this.scannerState.isStarting = true;
        const toggle = document.getElementById('toggleScannerBtn');
        toggle.disabled = true;
        try {
            const { default: decode } = await import('jsqr');
            if (this.lifecycle.signal.aborted) return;
            // Request camera access
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { 
                    facingMode: 'environment',
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                } 
            });
            
            if (this.lifecycle.signal.aborted) {
                stream.getTracks().forEach(track => track.stop());
                return;
            }
            this.scannerState.stream = stream;
            this.scannerState.isActive = true;
            
            // Setup video element
            const video = document.getElementById('scannerVideo');
            const canvas = document.getElementById('scannerCanvas');
            const placeholder = document.getElementById('scannerPlaceholder');
            
            video.srcObject = stream;
            video.play();
            
            // Show video, hide placeholder
            video.style.display = 'block';
            placeholder.style.display = 'none';
            
            // Update UI
            this.updateScannerUI();
            
            // Start scanning loop
            this.startScanningLoop(decode);
            
            // Start cleanup timer
            this.startCleanupTimer();
            
            console.log('✅ QR Scanner started successfully');
            this.showNotification('Scanner started! Point camera at QR code', 'success');
            
        } catch (error) {
            console.error('❌ Error starting scanner:', error);
            this.showNotification('Failed to start scanner: ' + error.message, 'danger');
        } finally {
            this.scannerState.isStarting = false;
            toggle.disabled = false;
        }
    }

    async stopScanner() {
        console.log('🛑 Stopping QR Scanner...');
        
        if (this.scannerState.stream) {
            this.scannerState.stream.getTracks().forEach(track => track.stop());
            this.scannerState.stream = null;
        }
        
        if (this.scannerState.scanInterval) {
            clearInterval(this.scannerState.scanInterval);
            this.scannerState.scanInterval = null;
        }
        
        if (this.scannerState.cleanupTimer) {
            clearInterval(this.scannerState.cleanupTimer);
            this.scannerState.cleanupTimer = null;
        }
        
        this.scannerState.isActive = false;
        
        // Reset UI
        const video = document.getElementById('scannerVideo');
        const placeholder = document.getElementById('scannerPlaceholder');
        
        video.style.display = 'none';
        placeholder.style.display = 'block';
        
        this.updateScannerUI();
        
        console.log('✅ QR Scanner stopped');
        this.showNotification('Scanner stopped', 'info');
    }

    startScanningLoop(decode) {
        console.log('🔄 Starting scanning loop...');
        
        const video = document.getElementById('scannerVideo');
        const canvas = document.getElementById('scannerCanvas');
        const ctx = canvas.getContext('2d');
        
        this.scannerState.scanInterval = this.setInterval(() => {
            if (video.videoWidth > 0 && video.videoHeight > 0) {
                // Set canvas dimensions
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                
                // Draw video frame to canvas
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                
                // Get image data for QR detection
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                
                // Debug: Log scanning activity
                console.log('🔍 Scanning frame...', new Date().toISOString());
                
                // Simple QR code detection (basic pattern matching)
                // In a real implementation, you'd use a QR library like jsQR
                this.detectQRCode(imageData, decode);
            }
        }, 100); // Scan every 100ms
    }

    detectQRCode(imageData, decode) {
        try {
            // Check if scanner is in cooldown
            if (this.scannerState.isScanCooldown) {
                return;
            }
            
            // Use jsQR library for actual QR code detection
            const code = decode(imageData.data, imageData.width, imageData.height);
            
            console.log('🔍 jsQR result:', code);
            
            if (code && code.data && code.data.trim() !== '') {
                console.log('🔍 QR Code detected:', code.data);
                console.log('🔍 QR Code length:', code.data.length);
                console.log('🔍 QR Code first 50 chars:', code.data.substring(0, 50));
                
                // Check for duplicate QR code
                if (this.scannerState.recentlyScannedQRCodes.has(code.data)) {
                    console.log('🔄 Duplicate QR code detected');
                    this.showDuplicateMessage();
                    return;
                }
                
                // Clear duplicate message if showing
                if (this.scannerState.showingDuplicateMessage) {
                    this.scannerState.showingDuplicateMessage = false;
                }
                
                // Add to recently scanned codes
                this.scannerState.recentlyScannedQRCodes.add(code.data);
                
                // Parse the QR code data
                const qrData = this.parseQRCodeData(code.data);
                
                if (qrData && qrData.studentId) {
                    this.handleQRCodeScanned(qrData);
                }
            }
        } catch (error) {
            console.error('❌ Error detecting QR code:', error);
        }
    }

    parseQRCodeData(qrText) {
        console.log('🔍 Parsing QR data:', qrText);
        
        let eventId;
        let studentId;
        
        try {
            // Try to decode as base64 JSON first (exactly like mobile app)
            const decoded = qrText.trim().startsWith('{') ? qrText : atob(qrText);
            const payload = JSON.parse(decoded);
            
            console.log('📦 Decoded base64 payload:', payload);
            
            if (payload.eventId && payload.studentId) {
                // Traditional QR code with both eventId and studentId
                eventId = payload.eventId.toString();
                studentId = payload.studentId.toString();
            } else if (payload.studentId) {
                // Offline QR code with only studentId
                studentId = payload.studentId.toString();
            }
        } catch (e) {
            // If base64 decoding fails, treat raw as student ID (exactly like mobile app)
            studentId = qrText;
        }
        
        return { eventId, studentId };
    }

    async handleQRCodeScanned(qrData) {
        console.log('📱 QR Code scanned:', qrData);
        
        // Don't process empty QR data
        if (!originalQRText || originalQRText.trim() === '') {
            console.log('❌ Empty QR data - ignoring');
            return;
        }
        
        let eventId;
        let studentId;
        
        try {
            // Handle different QR code formats exactly like mobile app
            if (qrData.eventId && qrData.studentId) {
                // Traditional QR code with both eventId and studentId
                eventId = qrData.eventId;
                studentId = qrData.studentId;
            } else if (qrData.studentId) {
                // Offline QR code with only studentId
                studentId = qrData.studentId;
                
                if (this.scannerState.isOfflineMode) {
                    // Offline mode: use selected event
                    if (!this.scannerState.selectedEvent) {
                        this.showNotification('No event selected for offline mode!', 'warning');
                        return;
                    }
                    eventId = this.scannerState.selectedEvent;
                } else {
                    // Auto event mode: use UI selection
                    eventId = document.getElementById('qrScannerEventSelect').value;
                    if (!eventId) {
                        this.showNotification('No event selected!', 'warning');
                        return;
                    }
                }
            } else {
                // Try to parse as plain student ID for offline mode
                studentId = qrData;
                
                if (this.scannerState.isOfflineMode) {
                    // Offline mode: use selected event
                    if (!this.scannerState.selectedEvent) {
                        this.showNotification('No event selected for offline mode!', 'warning');
                        return;
                    }
                    eventId = this.scannerState.selectedEvent;
                } else {
                    // Auto event mode: use UI selection
                    eventId = document.getElementById('qrScannerEventSelect').value;
                    if (!eventId) {
                        this.showNotification('No event selected!', 'warning');
                        return;
                    }
                }
            }
        } catch (e) {
            // If parsing fails, treat raw as student ID for offline mode
            studentId = qrData;
            
            if (this.scannerState.isOfflineMode) {
                // Offline mode: use selected event
                if (!this.scannerState.selectedEvent) {
                    this.showNotification('No event selected for offline mode!', 'warning');
                    return;
                }
                eventId = this.scannerState.selectedEvent;
            } else {
                // Auto event mode: use UI selection
                eventId = document.getElementById('qrScannerEventSelect').value;
                if (!eventId) {
                    this.showNotification('No event selected!', 'warning');
                    return;
                }
            }
        }
        
        try {
            // Check current attendance status first (like mobile app)
            const currentStatus = await this.getCurrentAttendanceStatus(eventId, studentId);
            console.log('📊 Current attendance status:', currentStatus);
            
            // Check if checkout is enabled and validate student status (like mobile app)
            if (this.scannerState.isCheckoutEnabled) {
                if (currentStatus === 'not_checked_in') {
                    // Student not checked in, but checkout mode is enabled
                    this.addToRecentScans({
                        studentId: studentId,
                        studentName: 'Student',
                        eventId: eventId,
                        status: 'warning',
                        message: 'Student not checked in - cannot check out',
                        timestamp: new Date()
                    });
                    this.showNotification('Student not checked in - cannot check out', 'warning');
                    return;
                } else if (currentStatus === 'checked_out') {
                    // Student already checked out
                    this.addToRecentScans({
                        studentId: studentId,
                        studentName: 'Student',
                        eventId: eventId,
                        status: 'warning',
                        message: 'Student already checked out',
                        timestamp: new Date()
                    });
                    this.showNotification('Student already checked out', 'warning');
                    return;
                }
            } else {
                // Check-in mode - check if student is already checked in
                if (currentStatus === 'checked_in') {
                    // Student already checked in
                    this.addToRecentScans({
                        studentId: studentId,
                        studentName: 'Student',
                        eventId: eventId,
                        status: 'warning',
                        message: 'Student already checked in',
                        timestamp: new Date()
                    });
                    this.showNotification('Student already checked in', 'warning');
                    return;
                }
            }
            
            // Send to backend exactly like mobile app
            const requestBody = {
                qrCodeData: btoa(JSON.stringify({ eventId: String(eventId), studentId: String(studentId) })),
                eventId: parseInt(eventId) || eventId,
                studentId: String(studentId),
            };
            
            console.log('📡 Sending QR scan request:', requestBody);
            
            // Mark attendance exactly like mobile app
            const response = await this.request(`${this.apiBaseUrl}/attendance/mark`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody)
            });
            
            console.log('📡 Response status:', response.status);
            console.log('📡 Response ok:', response.ok);
            
            if (response.ok) {
                const data = await response.json();
                console.log('📡 Response data:', data);
                
                if (data.success) {
                    console.log('✅ Success - showing success message');
                    
                    // Add to recent scans
                    this.addToRecentScans({
                        studentId: studentId,
                        studentName: data.attendance?.studentName || 'Student',
                        eventId: eventId,
                        status: 'success',
                        message: `Successfully ${data.action || 'checked in'}`,
                        timestamp: new Date()
                    });
                    
                    // Show success message exactly like mobile app
                    this.showSuccessMessage('Student', data.action || 'check_in');
                } else {
                    console.log('❌ API returned success=false');
                    
                    // Add to recent scans with error
                    this.addToRecentScans({
                        studentId: studentId,
                        studentName: 'Student',
                        eventId: eventId,
                        status: 'error',
                        message: data.message || 'Failed to mark attendance',
                        timestamp: new Date()
                    });
                    
                    this.showNotification('Failed to mark attendance: ' + (data.message || 'Unknown error'), 'danger');
                }
            } else {
                // Handle specific status codes properly
                const errorText = await response.text();
                console.log('❌ Response not ok:', errorText);
                
                let errorMessage = 'Network error';
                let scanStatus = 'error';
                
                try {
                    const errorData = JSON.parse(errorText);
                    if (errorData.message) {
                        errorMessage = errorData.message;
                        // Treat 409 (Conflict) as warning, not error
                        if (response.status === 409) {
                            scanStatus = 'warning';
                        }
                    }
                } catch (e) {
                    // If parsing fails, use default error message
                }
                
                // Add to recent scans
                this.addToRecentScans({
                    studentId: studentId,
                    studentName: 'Student',
                    eventId: eventId,
                    status: scanStatus,
                    message: errorMessage,
                    timestamp: new Date()
                });
                
                // Show appropriate notification
                if (response.status === 409) {
                    this.showNotification(errorMessage, 'warning');
                } else {
                    this.showNotification('Failed to mark attendance: ' + errorMessage, 'danger');
                }
            }
            
        } catch (error) {
            console.error('❌ Error marking attendance:', error);
            this.showNotification('Network error while marking attendance', 'danger');
        }
    }

    async getCurrentAttendanceStatus(eventId, studentId) {
        try {
            // Get recent attendances to check current status
            const response = await this.request(`${this.apiBaseUrl}/attendance/list_by_event?eventId=${encodeURIComponent(eventId)}`);
            
            if (!response.ok) {
                console.log('❌ Failed to fetch attendances for status check');
                return 'unknown';
            }
            
            const data = await response.json();
            if (!data.success) {
                console.log('❌ Failed to get attendance data for status check');
                return 'unknown';
            }
            
            // Find attendance record for this student and event
            const attendance = data.attendances.find(a => 
                a.eventId === String(eventId) && [a.studentId, a.studentNumber].includes(String(studentId))
            );
            
            if (!attendance) {
                return 'not_checked_in';
            }
            
            // Check if student is checked in or checked out
            if (attendance.checkInTime && !attendance.checkOutTime) {
                return 'checked_in';
            } else if (attendance.checkInTime && attendance.checkOutTime) {
                return 'checked_out';
            } else {
                return 'not_checked_in';
            }
            
        } catch (error) {
            console.error('❌ Error checking attendance status:', error);
            return 'unknown';
        }
    }

    addToRecentScans(scanData) {
        console.log('📝 Adding scan to recent scans:', scanData);
        
        this.scannerState.recentScans.unshift(scanData);
        
        // Keep only last 10 scans
        if (this.scannerState.recentScans.length > 10) {
            this.scannerState.recentScans = this.scannerState.recentScans.slice(0, 10);
        }
        
        this.updateRecentScansUI();
    }

    updateRecentScansUI() {
        console.log('🎨 Updating recent scans UI...');
        
        const recentScansList = document.getElementById('recentScansList');
        if (!recentScansList) return;
        
        if (this.scannerState.recentScans.length === 0) {
            recentScansList.innerHTML = cleanMarkup(`
                <div class="text-center text-muted">
                    <i class="fas fa-info-circle"></i> No scans yet
                </div>
            `);
            return;
        }
        
        const scansHTML = this.scannerState.recentScans.map(scan => {
            const statusClass = scan.status === 'success' ? 'success' : 
                               scan.status === 'error' ? 'error' : 'warning';
            
            return `
                <div class="scan-result ${statusClass}">
                    <div class="d-flex justify-content-between align-items-start">
                        <div>
                            <strong>${scan.studentName || scan.studentId}</strong><br>
                            <small>${scan.studentName ? `ID: ${scan.studentId} - ` : ''}${scan.message}</small>
                        </div>
                        <small>${scan.timestamp.toLocaleTimeString()}</small>
                    </div>
                </div>
            `;
        }).join('');
        
        recentScansList.innerHTML = cleanMarkup(scansHTML);
    }

    async handleManualEntry(event) {
        event.preventDefault();
        console.log('✍️ Handling manual entry...');
        
        const studentId = document.getElementById('manualStudentId').value.trim();
        const eventId = document.getElementById('manualEventSelect').value;
        
        if (!studentId || !eventId) {
            this.showNotification('Please fill in all fields!', 'warning');
            return;
        }
        
        try {
            // First, look up the user by student_id to get the user_id
            console.log('🔍 Looking up user by student_id:', studentId);
            const userResponse = await this.request(`${this.apiBaseUrl}/users/admin_list`);
            
            if (!userResponse.ok) {
                throw new Error(`Failed to fetch users: HTTP ${userResponse.status}`);
            }
            
            const userData = await userResponse.json();
            if (!userData.success) {
                throw new Error('Failed to fetch users data');
            }
            
            // Find the user with matching student_id
            const user = userData.users.find(u => u.student_id === studentId);
            if (!user) {
                this.showNotification(`Student with ID ${studentId} not found!`, 'danger');
                return;
            }
            
            console.log('✅ Found user:', user);
            
            // Create QR code data in the format expected by the API
            const qrCodeData = {
                studentId: parseInt(user.id), // Use the user.id (integer) instead of student_id (string)
                eventId: parseInt(eventId)
            };
            
            // Encode as base64 JSON
            const qrCodeDataString = btoa(JSON.stringify(qrCodeData));
            
            const requestBody = {
                qrCodeData: qrCodeDataString,
                eventId: parseInt(eventId),
                studentId: parseInt(user.id) // Use the user.id (integer)
            };
            
            console.log('📡 Sending manual entry request:', requestBody);
            console.log('📡 Manual Entry Data (decoded):', qrCodeData);
            
            const response = await this.request(`${this.apiBaseUrl}/attendance/mark`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody)
            });
            
            console.log('📡 Manual Entry API Response status:', response.status);
            
            if (response.ok) {
                const data = await response.json();
                console.log('📡 Manual Entry API Response data:', data);
                
                if (data.success) {
                    this.showNotification(`Attendance marked for ${user.name} (${studentId})!`, 'success');
                    
                    // Clear form
                    document.getElementById('manualStudentId').value = '';
                    document.getElementById('manualEventSelect').value = '';
                    
                    // Add to recent scans
                    this.addToRecentScans({
                        studentId: studentId,
                        studentName: user.name,
                        eventId: eventId,
                        status: 'success',
                        message: 'Manual entry - Attendance marked',
                        timestamp: new Date()
                    });
                } else {
                    this.showNotification('Failed to mark attendance: ' + (data.message || 'Unknown error'), 'danger');
                }
            } else {
                const errorText = await response.text();
                console.error('📡 Manual Entry API Error response:', errorText);
                throw new Error(`HTTP ${response.status}: ${errorText}`);
            }
            
        } catch (error) {
            console.error('❌ Error in manual entry:', error);
            this.showNotification('Network error while marking attendance', 'danger');
        }
    }

    onEventSelectionChange() {
        console.log('📅 Event selection changed in QR Scanner');
        // Update offline mode state based on event selection
        const selectedEvent = document.getElementById('qrScannerEventSelect').value;
        if (selectedEvent && this.scannerState.isOfflineMode) {
            this.scannerState.selectedEvent = selectedEvent;
        }
    }

    toggleCheckoutMode(enabled) {
        console.log('🔄 Toggling checkout mode:', enabled);
        this.scannerState.isCheckoutEnabled = enabled;
        
        // Clear recent scans when mode changes
        this.scannerState.recentlyScannedQRCodes.clear();
        this.scannerState.showingDuplicateMessage = false;
        
        this.showNotification(
            enabled ? 'Checkout mode ENABLED' : 'Checkout mode DISABLED',
            'info'
        );
        
        this.updateScannerUI();
    }

    toggleOfflineMode(enabled) {
        console.log('🔄 Toggling offline mode:', enabled);
        this.scannerState.isOfflineMode = enabled;
        
        if (enabled) {
            // In offline mode, require event selection
            const selectedEvent = document.getElementById('qrScannerEventSelect').value;
            if (!selectedEvent) {
                this.showNotification('Please select an event for offline mode!', 'warning');
                document.getElementById('offlineModeToggle').checked = false;
                this.scannerState.isOfflineMode = false;
                return;
            }
            this.scannerState.selectedEvent = selectedEvent;
        }
        
        // Clear recent scans when mode changes
        this.scannerState.recentlyScannedQRCodes.clear();
        this.scannerState.showingDuplicateMessage = false;
        
        this.showNotification(
            enabled ? 'Offline mode ENABLED' : 'Offline mode DISABLED',
            'info'
        );
        
        this.updateScannerUI();
    }

    startScanCooldown() {
        console.log('⏰ Starting scan cooldown...');
        this.scannerState.isScanCooldown = true;
        this.scannerState.cooldownSeconds = 2;
        
        if (this.scannerState.cooldownTimer) {
            clearInterval(this.scannerState.cooldownTimer);
        }
        
        this.scannerState.cooldownTimer = this.setInterval(() => {
            this.scannerState.cooldownSeconds--;
            
            // Update cooldown display
            const cooldownEl = document.getElementById('cooldownSeconds');
            if (cooldownEl) {
                cooldownEl.textContent = this.scannerState.cooldownSeconds;
            }
            
            if (this.scannerState.cooldownSeconds <= 0) {
                clearInterval(this.scannerState.cooldownTimer);
                this.scannerState.isScanCooldown = false;
                this.scannerState.showingSuccessMessage = false;
                this.scannerState.successStudentName = null;
                this.scannerState.successAction = null;
                
                // Hide success overlay
                const overlay = document.getElementById('successMessageOverlay');
                if (overlay) {
                    overlay.style.display = 'none';
                }
                
                this.updateScannerUI();
            }
        }, 1000);
        
        this.updateScannerUI();
    }

    showDuplicateMessage() {
        if (this.scannerState.isScanCooldown) return;
        if (this.scannerState.showingDuplicateMessage) return;
        
        console.log('🔄 Showing duplicate message');
        this.scannerState.showingDuplicateMessage = true;
        
        // Show duplicate overlay
        const overlay = document.getElementById('duplicateMessageOverlay');
        if (overlay) {
            overlay.style.display = 'flex';
        }
        
        // Auto-hide duplicate message after 3 seconds
        this.setTimeout(() => {
            this.dismissDuplicateMessage();
        }, 3000);
        
        this.updateScannerUI();
    }

    dismissDuplicateMessage() {
        console.log('❌ Dismissing duplicate message');
        this.scannerState.showingDuplicateMessage = false;
        
        // Hide duplicate overlay
        const overlay = document.getElementById('duplicateMessageOverlay');
        console.log('🔍 Found overlay element:', overlay);
        if (overlay) {
            console.log('🔍 Hiding overlay, current display:', overlay.style.display);
            overlay.style.display = 'none';
            console.log('🔍 Overlay display after hiding:', overlay.style.display);
        } else {
            console.log('❌ Overlay element not found!');
        }
        
        // Don't clear recently scanned codes - keep them to prevent multiple entries
        // this.scannerState.recentlyScannedQRCodes.clear();
        
        this.updateScannerUI();
    }

    showSuccessMessage(studentName, action) {
        console.log('✅ Showing success message:', studentName, action);
        this.scannerState.showingSuccessMessage = true;
        this.scannerState.successStudentName = studentName;
        this.scannerState.successAction = action;
        
        // Update success overlay content
        const overlay = document.getElementById('successMessageOverlay');
        const icon = document.getElementById('successIcon');
        const title = document.getElementById('successTitle');
        const studentNameEl = document.getElementById('successStudentName');
        
        if (overlay && icon && title && studentNameEl) {
            // Update icon and colors based on action
            if (action === 'check_in') {
                icon.className = 'fas fa-login fa-3x text-success mb-3';
                title.textContent = 'CHECKED IN';
                title.className = 'text-success';
            } else {
                icon.className = 'fas fa-logout fa-3x text-primary mb-3';
                title.textContent = 'CHECKED OUT';
                title.className = 'text-primary';
            }
            
            studentNameEl.textContent = studentName;
            overlay.style.display = 'flex';
        }
        
        this.startScanCooldown();
        this.updateScannerUI();
    }

    updateScannerUI() {
        console.log('🎨 Updating scanner UI...');
        
        const statusBadge = document.getElementById('scannerStatus');
        const toggleBtn = document.getElementById('toggleScannerBtn');
        const infoAlert = document.getElementById('scannerInfo');
        const infoText = document.getElementById('scannerInfoText');
        
        if (this.scannerState.isActive) {
            statusBadge.textContent = 'Active';
            statusBadge.className = 'badge bg-success me-2';
            toggleBtn.innerHTML = cleanMarkup('<i class="fas fa-stop"></i> Stop Scanner');
            toggleBtn.className = 'btn btn-sm btn-outline-danger';
            
            infoAlert.style.display = 'block';
            
            // Enhanced status message based on modes
            let statusMessage = 'Scanner is active - Point camera at QR code';
            if (this.scannerState.isCheckoutEnabled) {
                statusMessage += ' (Checkout Mode)';
            }
            if (this.scannerState.isOfflineMode) {
                statusMessage += ' (Offline Mode)';
            }
            if (this.scannerState.isScanCooldown) {
                statusMessage += ` (Cooldown: ${this.scannerState.cooldownSeconds}s)`;
            }
            
            infoText.textContent = statusMessage;
        } else {
            statusBadge.textContent = 'Inactive';
            statusBadge.className = 'badge bg-secondary me-2';
            toggleBtn.innerHTML = cleanMarkup('<i class="fas fa-play"></i> Start Scanner');
            toggleBtn.className = 'btn btn-sm btn-outline-primary';
            
            infoAlert.style.display = 'none';
        }
        
        // Update mode indicators
        this.updateModeIndicators();
    }

    updateModeIndicators() {
        // Update checkout mode toggle
        const checkoutToggle = document.getElementById('checkoutModeToggle');
        if (checkoutToggle) {
            checkoutToggle.checked = this.scannerState.isCheckoutEnabled;
        }
        
        // Update offline mode toggle
        const offlineToggle = document.getElementById('offlineModeToggle');
        if (offlineToggle) {
            offlineToggle.checked = this.scannerState.isOfflineMode;
        }
    }

    cleanupRecentlyScannedCodes() {
        console.log('🧹 Cleaning up recently scanned codes');
        this.scannerState.recentlyScannedQRCodes.clear();
    }

    startCleanupTimer() {
        if (this.scannerState.cleanupTimer) {
            clearInterval(this.scannerState.cleanupTimer);
        }
        
        this.scannerState.cleanupTimer = this.setInterval(() => {
            console.log('🧹 Auto-cleaning up recently scanned codes');
            this.scannerState.recentlyScannedQRCodes.clear();
        }, 5 * 60 * 1000); // 5 minutes
    }

    async generateTestQRCode() {
        console.log('🎨 Generating test QR code...');
        
        const studentId = document.getElementById('testQRInput').value.trim();
        if (!studentId) {
            this.showNotification('Please enter a student ID!', 'warning');
            return;
        }
        
        try {
            const qrContainer = document.getElementById('testQRCode');
            
            // Clear previous QR code
            qrContainer.innerHTML = cleanMarkup('');
            
            // Create QR code data in the same format as mobile app
            let qrData;
            let qrText;
            
            if (this.scannerState.isOfflineMode) {
                // Offline mode: create QR with only studentId
                qrData = {
                    studentId: studentId
                };
                qrText = JSON.stringify(qrData);
                console.log('📱 Generating offline QR code:', qrData);
            } else {
                // Traditional mode: create QR with eventId and studentId
                const selectedEvent = document.getElementById('qrScannerEventSelect').value;
                if (!selectedEvent) {
                    this.showNotification('Please select an event for traditional QR code!', 'warning');
                    return;
                }
                qrData = {
                    eventId: parseInt(selectedEvent),
                    studentId: studentId
                };
                qrText = JSON.stringify(qrData);
                console.log('📱 Generating traditional QR code:', qrData);
            }
            
            const { default: QRCode } = await import('qrcode');
            const canvas = document.createElement('canvas');
            qrContainer.append(canvas);
            QRCode.toCanvas(canvas, qrText, {
                width: 200,
                height: 200,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                }
            }, (error) => {
                if (error) {
                    console.error('❌ Error generating QR code:', error);
                    qrContainer.innerHTML = cleanMarkup('<p class="text-danger">Error generating QR code</p>');
                } else {
                    console.log('✅ Test QR code generated successfully');
                    qrContainer.insertAdjacentHTML('beforeend', cleanMarkup(`
                        <div class="mt-2">
                            <small class="text-muted">Student ID: ${studentId}</small>
                            <br>
                            <small class="text-muted">Format: ${this.scannerState.isOfflineMode ? 'Offline' : 'Traditional'}</small>
                            <br>
                            <small class="text-muted">Data: ${qrText}</small>
                        </div>
                    `));
                }
            });
            
        } catch (error) {
            console.error('❌ Error in QR generation:', error);
            this.showNotification('Failed to generate QR code', 'danger');
        }
    }
}
