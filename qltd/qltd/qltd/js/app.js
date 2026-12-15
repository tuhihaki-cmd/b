document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('task-modal');
    const taskForm = document.getElementById('task-form');

    // Hàm cập nhật toàn bộ giao diện khi dữ liệu thay đổi
    function refreshAll() {
        updateKPIUI();
        GanttModule.render(refreshAll);
        BOQModule.render(openEditModal, refreshAll, refreshAll);
        ChartModule.renderSCurve();
    }

    // Cập nhật 4 thẻ KPI trên cùng
    function updateKPIUI() {
        const kpi = DataManager.calculateKPIs();
        document.getElementById('kpi-overall-progress').textContent = `${kpi.overallProgress}%`;
        document.getElementById('kpi-total-budget').textContent = BOQModule.formatCurrency(kpi.totalBudget);
        document.getElementById('kpi-actual-value').textContent = BOQModule.formatCurrency(kpi.actualValue);
        document.getElementById('kpi-critical-count').textContent = `${kpi.criticalCount} công tác`;
    }

    // Chuyển đổi các Tab chức năng
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));

            btn.classList.add('active');
            const targetTab = btn.dataset.tab;
            document.getElementById(targetTab).classList.add('active');

            // Render lại biểu đồ khi chuyển tab để tránh lỗi kích thước khung hình
            if (targetTab === 'tab-gantt') GanttModule.render(refreshAll);
            if (targetTab === 'tab-scurve') ChartModule.renderSCurve();
        });
    });

    // Chuyển chế độ xem Gantt (Ngày / Tuần / Tháng)
    document.querySelectorAll('.btn-mode').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.btn-mode').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            GanttModule.changeViewMode(btn.dataset.mode);
        });
    });

    // Đổ danh sách công tác vào dropdown phụ thuộc trong Modal
    function populateDependencySelect(excludeId = null) {
        const select = document.getElementById('task-dep');
        select.innerHTML = '<option value="">-- Không phụ thuộc --</option>';
        DataManager.getTasks().forEach(t => {
            if (t.id !== excludeId) {
                const opt = document.createElement('option');
                opt.value = t.id;
                opt.textContent = `[${t.code}] ${t.name}`;
                select.appendChild(opt);
            }
        });
    }

    // Mở Modal thêm mới
    document.getElementById('btn-open-task-modal').addEventListener('click', () => {
        taskForm.reset();
        document.getElementById('task-id').value = '';
        document.getElementById('modal-title').textContent = 'Thêm Công Tác Mới';
        populateDependencySelect();
        modal.classList.add('show');
    });

    // Mở Modal chỉnh sửa
    function openEditModal(taskId) {
        const task = DataManager.getTasks().find(t => t.id === taskId);
        if (!task) return;

        document.getElementById('modal-title').textContent = 'Chỉnh Sửa Công Tác';
        document.getElementById('task-id').value = task.id;
        document.getElementById('task-code').value = task.code;
        document.getElementById('task-unit').value = task.unit;
        document.getElementById('task-name').value = task.name;
        document.getElementById('task-volume').value = task.volume;
        document.getElementById('task-price').value = task.price;
        document.getElementById('task-start').value = task.start;
        document.getElementById('task-end').value = task.end;
        document.getElementById('task-progress').value = task.progress;
        document.getElementById('task-critical').checked = task.critical;

        populateDependencySelect(task.id);
        document.getElementById('task-dep').value = task.dependencies.split(',')[0].trim();
        modal.classList.add('show');
    }

    // Đóng Modal
    document.querySelector('.close-modal').addEventListener('click', () => {
        modal.classList.remove('show');
    });

    // Xử lý lưu Form Thêm/Sửa công tác
    taskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('task-id').value;
        const taskData = {
            code: document.getElementById('task-code').value,
            unit: document.getElementById('task-unit').value,
            name: document.getElementById('task-name').value,
            volume: Number(document.getElementById('task-volume').value),
            price: Number(document.getElementById('task-price').value),
            start: document.getElementById('task-start').value,
            end: document.getElementById('task-end').value,
            dependencies: document.getElementById('task-dep').value,
            progress: Number(document.getElementById('task-progress').value),
            critical: document.getElementById('task-critical').checked
        };

        if (id) {
            taskData.id = id;
            DataManager.updateTask(taskData);
        } else {
            DataManager.addTask(taskData);
        }

        modal.classList.remove('show');
        refreshAll();
    });

    // Xuất Excel
    document.getElementById('btn-export-excel').addEventListener('click', () => {
        BOQModule.exportToExcel();
    });

    // Reset dữ liệu mẫu
    document.getElementById('btn-reset-data').addEventListener('click', () => {
        if (confirm('Khôi phục lại toàn bộ dữ liệu mẫu ban đầu?')) {
            DataManager.resetAll();
            LogsModule.render();
            refreshAll();
        }
    });

    // Khởi chạy ban đầu
    LogsModule.init();
    refreshAll();
    // Khởi chạy ban đầu
    LogsModule.init();
    EstimateImporter.init(refreshAll);
    refreshAll();
    // Khởi chạy qua cổng xác thực tài khoản & phân quyền nhóm
    AuthModule.initAuthUI(() => {
        LogsModule.init();
        EstimateImporter.init(refreshAll);
        refreshAll();
    });
});
