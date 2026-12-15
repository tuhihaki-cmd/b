const EstimateImporter = {
    parsedTasks: [],

    init(onImportSuccessCallback) {
        const modal = document.getElementById('import-modal');
        const fileInput = document.getElementById('estimate-file-input');
        const dropZone = document.getElementById('drop-zone');
        const btnConfirm = document.getElementById('btn-confirm-import');
        const startDateInput = document.getElementById('import-start-date');

        // Mặc định ngày khởi công cho dự toán mới là hôm nay
        startDateInput.value = new Date().toISOString().split('T')[0];

        // Mở modal khi bấm nút trên Header
        document.getElementById('btn-open-import-modal').addEventListener('click', () => {
            this.parsedTasks = [];
            document.getElementById('import-preview-container').style.display = 'none';
            btnConfirm.disabled = true;
            fileInput.value = '';
            modal.classList.add('show');
        });

        // Đóng modal
        document.getElementById('close-import-modal').addEventListener('click', () => {
            modal.classList.remove('show');
        });

        // Click vùng chọn file
        dropZone.addEventListener('click', () => fileInput.click());

        // Kéo thả file Excel
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            if (e.dataTransfer.files.length) {
                this.handleFile(e.dataTransfer.files[0]);
            }
        });

        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length) {
                this.handleFile(e.target.files[0]);
            }
        });

        // Xác nhận nạp dữ liệu vào hệ thống
        btnConfirm.addEventListener('click', () => {
            if (this.parsedTasks.length === 0) return;

            const mode = document.querySelector('input[name="import-mode"]:checked').value;
            const baseStartDate = new Date(startDateInput.value || new Date());

            // Tính toán ngày bắt đầu - kết thúc nối tiếp cơ bản cho từng công tác
            let currentOffsetDays = 0;
            const finalTasks = this.parsedTasks.map((item, idx) => {
                // Ước tính số ngày thi công dựa trên khối lượng (tối thiểu 2 ngày, tối đa 15 ngày)
                const duration = Math.min(15, Math.max(2, Math.ceil(item.volume / 50)));
                
                const start = new Date(baseStartDate);
                start.setDate(start.getDate() + currentOffsetDays);
                
                const end = new Date(start);
                end.setDate(end.getDate() + duration);

                // Gối đầu nhẹ 1 ngày giữa các công tác
                currentOffsetDays += Math.max(1, duration - 1);

                return {
                    id: 'T' + (Date.now().toString().slice(-4)) + idx,
                    code: item.code,
                    name: item.name,
                    unit: item.unit,
                    volume: item.volume,
                    price: item.price,
                    start: start.toISOString().split('T')[0],
                    end: end.toISOString().split('T')[0],
                    progress: 0,
                    dependencies: idx > 0 ? ('T' + (Date.now().toString().slice(-4)) + (idx - 1)) : '',
                    critical: idx % 3 === 0 // Đánh dấu tạm đường găng cho các công tác chính
                };
            });

            if (mode === 'replace') {
                DataManager.saveTasks(finalTasks);
            } else {
                const existing = DataManager.getTasks();
                DataManager.saveTasks([...existing, ...finalTasks]);
            }

            modal.classList.remove('show');
            if (onImportSuccessCallback) onImportSuccessCallback();
            alert(`Đã nhận diện và nhập thành công ${finalTasks.length} công tác từ bảng dự toán!`);
        });
    },

    // Đọc file Excel và nhận diện cấu trúc cột
    handleFile(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            
            // Chuyển sheet thành mảng 2 chiều để tự dò dòng tiêu đề
            const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
            this.detectAndParseRows(rows);
        };
        reader.readAsArrayBuffer(file);
    },

    // Thuật toán nhận diện thông minh các cột Dự toán Xây dựng
    detectAndParseRows(rows) {
        let headerRowIndex = -1;
        let colMap = {
            code: -1,
            name: -1,
            unit: -1,
            volume: -1,
            price: -1,
            priceVL: -1,
            priceNC: -1,
            priceMTC: -1,
            totalAmount: -1
        };

        // 1. Quét 25 dòng đầu tiên để tìm dòng chứa tiêu đề bảng dự toán
        for (let i = 0; i < Math.min(25, rows.length); i++) {
            const rowStr = rows[i].map(cell => String(cell).toLowerCase().trim());
            const hasName = rowStr.some(c => c.includes('tên công tác') || c.includes('nội dung') || c.includes('hạng mục') || c.includes('danh mục'));
            const hasVolOrUnit = rowStr.some(c => c.includes('khối lượng') || c.includes('đơn vị') || c.includes('đvt'));

            if (hasName && hasVolOrUnit) {
                headerRowIndex = i;
                rowStr.forEach((cell, colIdx) => {
                    if (cell.includes('mã hiệu') || cell.includes('mã đm') || cell === 'mã') colMap.code = colIdx;
                    else if (cell.includes('tên công tác') || cell.includes('nội dung') || cell.includes('hạng mục') || cell.includes('danh mục')) colMap.name = colIdx;
                    else if (cell.includes('đvt') || cell.includes('đơn vị')) colMap.unit = colIdx;
                    else if (cell.includes('khối lượng') || cell === 'kl') colMap.volume = colIdx;
                    else if (cell.includes('vật liệu') || cell === 'vl') colMap.priceVL = colIdx;
                    else if (cell.includes('nhân công') || cell === 'nc') colMap.priceNC = colIdx;
                    else if (cell.includes('máy') || cell === 'mtc') colMap.priceMTC = colIdx;
                    else if (cell.includes('đơn giá')) colMap.price = colIdx;
                    else if (cell.includes('thành tiền')) colMap.totalAmount = colIdx;
                });
                break;
            }
        }

        if (headerRowIndex === -1 || colMap.name === -1) {
            alert('Không nhận diện được tiêu đề bảng dự toán! Vui lòng đảm bảo file có cột "Tên công tác" và "Khối lượng" hoặc "Đơn vị".');
            return;
        }

        // 2. Bóc tách từng dòng công tác bên dưới dòng tiêu đề
        const extracted = [];
        for (let r = headerRowIndex + 1; r < rows.length; r++) {
            const row = rows[r];
            const rawName = String(row[colMap.name] || '').trim();
            const rawCode = colMap.code !== -1 ? String(row[colMap.code] || '').trim() : '';
            const rawUnit = colMap.unit !== -1 ? String(row[colMap.unit] || '').trim() : '';

            // Bỏ qua dòng trống, dòng tiêu đề chương/phần (thường không có đơn vị tính & khối lượng) hoặc dòng tổng cộng
            if (!rawName || rawName.toLowerCase().includes('tổng cộng') || rawName.toLowerCase().includes('cộng hạng mục')) continue;

            const volume = this.parseNumber(colMap.volume !== -1 ? row[colMap.volume] : 0);
            if (volume <= 0 && !rawUnit) continue; // Bỏ qua dòng tiêu đề nhóm (VD: "I. PHẦN MÓNG")

            // Tính đơn giá: ưu tiên cột Đơn giá tổng, nếu tách VL + NC + MTC thì tự cộng lại
            let unitPrice = 0;
            if (colMap.price !== -1 && this.parseNumber(row[colMap.price]) > 0) {
                unitPrice = this.parseNumber(row[colMap.price]);
            } else if (colMap.priceVL !== -1 || colMap.priceNC !== -1 || colMap.priceMTC !== -1) {
                const vl = colMap.priceVL !== -1 ? this.parseNumber(row[colMap.priceVL]) : 0;
                const nc = colMap.priceNC !== -1 ? this.parseNumber(row[colMap.priceNC]) : 0;
                const mtc = colMap.priceMTC !== -1 ? this.parseNumber(row[colMap.priceMTC]) : 0;
                unitPrice = vl + nc + mtc;
            } else if (colMap.totalAmount !== -1 && volume > 0) {
                unitPrice = Math.round(this.parseNumber(row[colMap.totalAmount]) / volume);
            }

            extracted.push({
                code: rawCode || `CV.${extracted.length + 1}`,
                name: rawName,
                unit: rawUnit || 'công tác',
                volume: volume || 1,
                price: unitPrice
            });
        }

        this.parsedTasks = extracted;
        this.renderPreview();
    },

    // Chuẩn hóa số từ Excel (xử lý dấu phẩy, dấu chấm phân cách hàng nghìn)
    parseNumber(val) {
        if (typeof val === 'number') return val;
        if (!val) return 0;
        const cleaned = String(val).replace(/,/g, '').replace(/\s+/g, '');
        const num = parseFloat(cleaned);
        return isNaN(num) ? 0 : num;
    },

    // Hiển thị bảng xem trước các công tác đã nhận diện
    renderPreview() {
        const container = document.getElementById('import-preview-container');
        const tbody = document.getElementById('import-preview-body');
        const countBadge = document.getElementById('detected-count');
        const totalBadge = document.getElementById('detected-total-value');
        const btnConfirm = document.getElementById('btn-confirm-import');

        tbody.innerHTML = '';
        let totalVal = 0;

        this.parsedTasks.forEach((t, index) => {
            const amount = t.volume * t.price;
            totalVal += amount;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${index + 1}</td>
                <td><strong>${t.code}</strong></td>
                <td>${t.name}</td>
                <td>${t.unit}</td>
                <td>${t.volume}</td>
                <td>${BOQModule.formatCurrency(t.price)}</td>
                <td><strong>${BOQModule.formatCurrency(amount)}</strong></td>
            `;
            tbody.appendChild(tr);
        });

        countBadge.textContent = `${this.parsedTasks.length} công tác`;
        totalBadge.textContent = BOQModule.formatCurrency(totalVal);
        container.style.display = 'block';
        btnConfirm.disabled = this.parsedTasks.length === 0;
    }
};