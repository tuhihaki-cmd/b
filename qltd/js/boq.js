const BOQModule = {
    formatCurrency(num) {
        return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
    },

    render(onEditClick, onDeleteClick, onQuickProgressChange) {
        const tasks = DataManager.getTasks();
        const tbody = document.getElementById('boq-table-body');
        tbody.innerHTML = '';

        tasks.forEach(task => {
            const totalAmount = Number(task.volume) * Number(task.price);
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${task.code}</strong></td>
                <td>
                    ${task.name}
                    ${task.critical ? '<span class="badge-critical">Đường găng</span>' : ''}
                </td>
                <td>${task.unit}</td>
                <td>${task.volume}</td>
                <td>${this.formatCurrency(task.price)}</td>
                <td><strong>${this.formatCurrency(totalAmount)}</strong></td>
                <td><small>${task.start} <br>→ ${task.end}</small></td>
                <td>
                    <input type="number" min="0" max="100" value="${task.progress}" 
                           class="quick-progress-input" data-id="${task.id}" style="width: 65px; padding: 4px;"> %
                </td>
                <td>
                    <button class="btn btn-edit" data-id="${task.id}">Sửa</button>
                    <button class="btn btn-danger" data-id="${task.id}">Xóa</button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        // Gắn sự kiện cập nhật nhanh % ngay trên bảng
        tbody.querySelectorAll('.quick-progress-input').forEach(input => {
            input.addEventListener('change', (e) => {
                let val = Math.min(100, Math.max(0, Number(e.target.value)));
                DataManager.updateTask({ id: e.target.dataset.id, progress: val });
                onQuickProgressChange();
            });
        });

        // Gắn sự kiện nút Sửa
        tbody.querySelectorAll('.btn-edit').forEach(btn => {
            btn.addEventListener('click', () => onEditClick(btn.dataset.id));
        });

        // Gắn sự kiện nút Xóa
        tbody.querySelectorAll('.btn-danger').forEach(btn => {
            btn.addEventListener('click', () => {
                if (confirm('Xóa công tác này khỏi dự án?')) {
                    DataManager.deleteTask(btn.dataset.id);
                    onDeleteClick();
                }
            });
        });
    },

    exportToExcel() {
        const tasks = DataManager.getTasks();
        const exportData = tasks.map((t, index) => ({
            'STT': index + 1,
            'Mã hiệu': t.code,
            'Tên công tác': t.name,
            'ĐVT': t.unit,
            'Khối lượng KH': Number(t.volume),
            'Đơn giá (VNĐ)': Number(t.price),
            'Thành tiền KH (VNĐ)': Number(t.volume) * Number(t.price),
            'Ngày bắt đầu': t.start,
            'Ngày kết thúc': t.end,
            'Tiến độ (%)': Number(t.progress),
            'Giá trị hoàn thành (VNĐ)': (Number(t.volume) * Number(t.price) * Number(t.progress)) / 100,
            'Đường găng': t.critical ? 'Có' : 'Không'
        }));

        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'TienDo_BOQ');
        XLSX.writeFile(workbook, 'BaoCao_TienDo_XayDung.xlsx');
    }
};