class PDFEditorApp {
    constructor() {
        this.currentPDF = null;
        this.currentPage = 1;
        this.totalPages = 1;
        this.scale = 1.5; // The scale you render the PDF at
        this.selectedTextElement = null;
        this.edits = []; 

        this.elements = {
            uploadSection: document.getElementById('uploadSection'),
            editorSection: document.getElementById('editorSection'),
            fileInput: document.getElementById('fileInput'),
            uploadArea: document.getElementById('uploadArea'),
            fileName: document.getElementById('fileName'),
            pageInfo: document.getElementById('pageInfo'),
            pdfCanvas: document.getElementById('pdfCanvas'),
            textLayer: document.getElementById('textLayer'),
            fontSizeSlider: document.getElementById('fontSize'),
            fontSizeValue: document.getElementById('fontSizeValue'),
            fontBoldBtn: document.getElementById('fontBoldBtn'),
            fontItalicBtn: document.getElementById('fontItalicBtn'),
            textColorPicker: document.getElementById('textColor'),
            textBgColorPicker: document.getElementById('textBgColor'),
            fontFamilySelect: document.getElementById('fontFamily'),
            selectedTextInput: document.getElementById('selectedTextInput'),
            applyChangesBtn: document.getElementById('applyChangesBtn'),
            downloadBtn: document.getElementById('downloadBtn'),
        };

        this.initializeEventListeners();
    }

    initializeEventListeners() {
        this.elements.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        this.elements.uploadArea.addEventListener('drop', (e) => this.handleFileDrop(e));
        this.elements.uploadArea.addEventListener('dragover', (e) => { e.preventDefault(); e.target.classList.add('dragover'); });
        this.elements.uploadArea.addEventListener('dragleave', (e) => e.target.classList.remove('dragover'));
        
        document.getElementById('prevPage').addEventListener('click', () => this.changePage(-1));
        document.getElementById('nextPage').addEventListener('click', () => this.changePage(1));
        
        this.elements.applyChangesBtn.addEventListener('click', () => this.applyTextChanges());
        this.elements.downloadBtn.addEventListener('click', () => this.downloadPDF());

        // Visual styling listeners
        this.elements.fontSizeSlider.addEventListener('input', (e) => this.updateVisualStyles(e));
        this.elements.fontBoldBtn.addEventListener('click', (e) => this.updateVisualStyles(e));
        this.elements.fontItalicBtn.addEventListener('click', (e) => this.updateVisualStyles(e));
        this.elements.textColorPicker.addEventListener('input', (e) => this.updateVisualStyles(e));
        this.elements.textBgColorPicker.addEventListener('input', (e) => this.updateVisualStyles(e));
        this.elements.fontFamilySelect.addEventListener('change', (e) => this.updateVisualStyles(e));
        this.elements.selectedTextInput.addEventListener('input', (e) => this.updateVisualStyles(e));
    }

    async downloadPDF() {
        if (!this.currentPDF || !this.currentPDF.filename) {
            alert('Please upload a file first.');
            return;
        }
        if (this.edits.length === 0) {
            alert('No changes have been applied. Please click "Apply Changes" to record your edits before downloading.');
            return;
        }

        try {
            const response = await fetch('/api/download', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filename: this.currentPDF.filename, edits: this.edits }),
            });
            const result = await response.json();
            if (result.success) {
                window.open(result.url, '_blank');
            } else {
                throw new Error(result.error || 'Server failed to create edited PDF.');
            }
        } catch (error) {
            console.error('Download failed:', error);
            alert(`Download failed: ${error.message}. (Is the backend server running?)`);
        }
    }

    applyTextChanges() {
        if (!this.selectedTextElement) {
            alert('Please select a text element first.');
            return;
        }
        
        const editData = {
            page: this.currentPage - 1,
            text: this.elements.selectedTextInput.value,
            x: parseFloat(this.selectedTextElement.dataset.x),
            y: parseFloat(this.selectedTextElement.dataset.y),
            originalWidth: parseFloat(this.selectedTextElement.dataset.width),
            originalHeight: parseFloat(this.selectedTextElement.dataset.height),
            
            // ✅ FIXED: Send the *unscaled* font size from the slider
            size: parseInt(this.elements.fontSizeSlider.value), 
            
            color: this.hexToRgb(this.elements.textColorPicker.value),
            backgroundColor: this.hexToRgb(this.elements.textBgColorPicker.value),
            fontFamily: this.elements.fontFamilySelect.value,
            isBold: this.elements.fontBoldBtn.classList.contains('active'),
            isItalic: this.elements.fontItalicBtn.classList.contains('active'),
        };

        this.edits.push(editData);
        console.log("Edit recorded:", editData);
        alert('Changes applied and recorded! You can apply more changes or click Download.');
    }

    // ✅ FIXED: This function now sets the slider to the *unscaled* size
    selectTextElement(element) {
        if (this.selectedTextElement) {
            this.selectedTextElement.classList.remove('selected');
        }
        this.selectedTextElement = element;
        element.classList.add('selected');

        this.elements.selectedTextInput.value = element.textContent;
        const style = window.getComputedStyle(element);

        // ✅ FIXED: Read the unscaled size from the dataset
        // We use unscaledHeight as it's the closest to "font size points"
        const unscaledSize = parseFloat(element.dataset.unscaledSize);
        // Estimate a 'pt' size. Bounding boxes are usually taller than 'pt' size.
        const approxFontSize = Math.round(unscaledSize * 0.9); 

        this.elements.fontSizeSlider.value = approxFontSize;
        this.elements.fontSizeValue.textContent = `${approxFontSize}px`;
        
        this.elements.fontBoldBtn.classList.toggle('active', style.fontWeight === 'bold' || parseInt(style.fontWeight) >= 700);
        this.elements.fontItalicBtn.classList.toggle('active', style.fontStyle === 'italic');
        this.elements.textColorPicker.value = this.rgbToHex(style.color);
        this.elements.textBgColorPicker.value = this.rgbToHex(style.backgroundColor);
        
        // Try to match the font in the dropdown
        const computedFont = style.fontFamily.split(',')[0].replace(/"/g, '').trim();
        const matchingOption = Array.from(this.elements.fontFamilySelect.options).find(opt => computedFont.includes(opt.value));
        if (matchingOption) {
            this.elements.fontFamilySelect.value = matchingOption.value;
        } else {
            this.elements.fontFamilySelect.value = "Helvetica"; // Default fallback
        }
    }
    
    // ✅ FIXED: This function now scales the visual size from the slider value
    updateVisualStyles(event) {
        if (!this.selectedTextElement) return;
        if (event && event.currentTarget && event.currentTarget.classList.contains('btn-format')) { 
            event.currentTarget.classList.toggle('active');
        }

        // Get the unscaled size from slider
        const newUnscaledSize = parseInt(this.elements.fontSizeSlider.value);
        this.elements.fontSizeValue.textContent = `${newUnscaledSize}px`;

        // Update the visual text content
        this.selectedTextElement.textContent = this.elements.selectedTextInput.value;
        
        // ✅ FIXED: Update visual font size by scaling the slider value
        this.selectedTextElement.style.fontSize = `${newUnscaledSize * this.scale}px`;
        
        this.selectedTextElement.style.fontWeight = this.elements.fontBoldBtn.classList.contains('active') ? 'bold' : 'normal';
        this.selectedTextElement.style.fontStyle = this.elements.fontItalicBtn.classList.contains('active') ? 'italic' : 'normal';
        this.selectedTextElement.style.color = this.elements.textColorPicker.value;
        this.selectedTextElement.style.fontFamily = this.elements.fontFamilySelect.value;
        this.selectedTextElement.style.backgroundColor = this.elements.textBgColorPicker.value;
    }

    async handleFileSelect(event) {
        const file = event.target.files[0];
        if (file) await this.processPDFFile(file);
    }

    async handleFileDrop(event) {
        event.preventDefault();
        this.elements.uploadArea.classList.remove('dragover');
        const file = event.dataTransfer.files[0];
        if (file) await this.processPDFFile(file);
    }
    
    async processPDFFile(file) {
        const formData = new FormData();
        formData.append('pdf', file);
        try {
            const response = await fetch('/api/upload', { method: 'POST', body: formData });
            const result = await response.json();
            if (!result.success) throw new Error(result.error);
            this.currentPDF = result.file;
            this.elements.fileName.textContent = this.currentPDF.originalname;
            this.elements.uploadSection.style.display = 'none';
            this.elements.editorSection.style.display = 'block';
            await this.loadPDF(this.currentPDF.url);
        } catch(error) {
            alert(`File upload failed: ${error.message}. (Is the backend server running?)`);
        }
    }

    async loadPDF(pdfUrl) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
        
        const pdf = await pdfjsLib.getDocument(pdfUrl).promise;
        this.totalPages = pdf.numPages;
        this.currentPage = 1;
        this.currentPDF.pdfDoc = pdf;
        await this.renderPage(this.currentPage);
    }
    
    async renderPage(pageNum) {
        const page = await this.currentPDF.pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: this.scale });

        this.elements.pdfCanvas.height = viewport.height;
        this.elements.pdfCanvas.width = viewport.width;

        // Set text layer size
        this.elements.textLayer.style.height = `${viewport.height}px`;
        this.elements.textLayer.style.width = `${viewport.width}px`;
        this.elements.textLayer.innerHTML = '';
        
        const context = this.elements.pdfCanvas.getContext('2d');
        
        await page.render({ canvasContext: context, viewport: viewport }).promise;
        await this.setupTextLayer(page, viewport);
        this.updatePageControls();
    }

    // ✅ FIXED: This function now stores the *unscaled* size
    async setupTextLayer(page, viewport) {
        const textContent = await page.getTextContent();
        const scale = viewport.scale;

        textContent.items.forEach(item => {
            if (item.str.trim().length === 0) return;

            const el = document.createElement('div');
            el.className = 'text-element';

            const unscaled_x = item.transform[4];
            const unscaled_y = item.transform[5];
            const unscaled_width = item.width;
            const unscaled_height = item.height;

            const x = unscaled_x * scale;
            const y = unscaled_y * scale;
            const width = unscaled_width * scale;
            const height = unscaled_height * scale;

            const top = viewport.height - y - height;

            Object.assign(el.style, {
                left: `${x}px`,
                top: `${top}px`,
                width: `${width}px`,
                height: `${height}px`,
                fontSize: `${height}px`, // Visual size is scaled
                fontFamily: item.fontName
            });

            // Store original unscaled values
            el.dataset.x = unscaled_x;
            el.dataset.y = unscaled_y;
            el.dataset.width = unscaled_width;
            el.dataset.height = unscaled_height;
            el.dataset.unscaledSize = unscaled_height; // ✅ Store unscaled size

            el.textContent = item.str;
            el.onclick = () => this.selectTextElement(el);
            this.elements.textLayer.appendChild(el);
        });
    }
    
    changePage(offset) {
        const newPage = this.currentPage + offset;
        if (newPage > 0 && newPage <= this.totalPages) {
            this.currentPage = newPage;
            this.renderPage(this.currentPage);
        }
    }

    updatePageControls() {
        this.elements.pageInfo.textContent = `Page ${this.currentPage} / ${this.totalPages}`;
    }

    hexToRgb(hex) {
        if (!hex) return { r: 255, g: 255, b: 255 }; 
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) } : { r: 0, g: 0, b: 0 };
    }

    rgbToHex(rgb) {
        if (!rgb || !rgb.includes('rgb')) return '#000000';
        let sep = rgb.includes(",") ? "," : " ";
        rgb = rgb.substr(4).split(")")[0].split(sep);
        
        let r = (+rgb[0]).toString(16), g = (+rgb[1]).toString(16), b = (+rgb[2]).toString(16);

        if (r.length == 1) r = "0" + r;
        if (g.length == 1) g = "0" + g;
        if (b.length == 1) b = "0" + b;

        return "#" + r + g + b;
    }
}

document.addEventListener('DOMContentLoaded', () => { new PDFEditorApp(); });