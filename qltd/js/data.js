const STORAGE_KEYS = {
    TASKS: 'construct_pro_tasks_v1',
    LOGS: 'construct_pro_logs_v1'
};

// Dữ liệu mẫu chuẩn ngành xây dựng
const DEFAULT_TASKS = [
    {
        id: 'T1',
        code: 'AB.11443',
        name: 'Đào đất hố móng bằng máy đào 1.25m3',
        unit: 'm3',
        volume: 1250,
        price: 45000,
        start: '2026-12-01',
        end: '2026-12-06',
        progress: 100,
        dependencies: '',
        critical: true
    },
    {
        id: 'T2',
        code: 'AF.11111',
        name: 'Bê tông lót móng đá 4x6 M100',
        unit: 'm3',
        volume: 85,
        price: 1150000,
        start: '2026-12-07',
        end: '2026-12-10',
        progress: 100,
        dependencies: 'T1',
        critical: true
    },
    {
        id: 'T3',
        code: 'AF.61532',
        name: 'Cốt thép móng đường kính <= 18mm',
        unit: 'tấn',
        volume: 32.5,
        price: 18500000,
        start: '2026-12-11',
        end: '2026-12-17',
        progress: 80,
        dependencies: 'T2',
        critical: true
    },
    {
        id: 'T4',
        code: 'AF.81122',
        name: 'Ván khuôn móng & giằng móng',
        unit: '100m2',
        volume: 6.4,
        price: 14200000,
        start: '2026-12-14',
        end: '2026-12-19',
        progress: 50,
        dependencies: 'T2',
        critical: false
    },
    {
        id: 'T5',
        code: 'AF.11213',
        name: 'Đổ bê tông móng & cổ cột M300 thương phẩm',
        unit: 'm3',
        volume: 420,
        price: 1480000,
        start: '2026-12-20',
        end: '2026-12-23',
        progress: 0,
        dependencies: 'T3, T4',
        critical: true
    }
];

const DEFAULT_LOGS = [
    {
        id: 'L1',
        date: '2026-12-15',
        weather: '☀️ Nắng ráo - Thi công bình thường',
        manpower: '28 công nhân sắt, 1 cần trục tháp, 2 máy uốn cắt thép',
        note: 'Hoàn thành gia công lắp dựng cốt thép đài móng trục A-D. Tư vấn giám sát đã nghiệm thu chuyển bước.'
    }
];

const DataManager = {
    getGroupPrefix() {
        const user = (typeof AuthModule !== 'undefined') ? AuthModule.getCurrentUser() : null;
        return user ? `_${user.contractorId}` : '_default';
    },

    getTasks() {
        const key = STORAGE_KEYS.TASKS + this.getGroupPrefix();
        const raw = localStorage.getItem(key);
        if (!raw) {
            this.saveTasks(DEFAULT_TASKS);
            return [...DEFAULT_TASKS];
        }
        return JSON.parse(raw);
    },

    saveTasks(tasks) {
        const key = STORAGE_KEYS.TASKS + this.getGroupPrefix();
        localStorage.setItem(key, JSON.stringify(tasks));
    },

    addTask(task) {
        const tasks = this.getTasks();
        task.id = 'T' + (Date.now().toString().slice(-5));
        tasks.push(task);
        this.saveTasks(tasks);
    },

    updateTask(updatedTask) {
        let tasks = this.getTasks();
        tasks = tasks.map(t => t.id === updatedTask.id ? { ...t, ...updatedTask } : t);
        this.saveTasks(tasks);
    },

    deleteTask(id) {
        let tasks = this.getTasks();
        tasks = tasks.filter(t => t.id !== id);
        this.saveTasks(tasks);
    },

    getLogs() {
        const key = STORAGE_KEYS.LOGS + this.getGroupPrefix();
        const raw = localStorage.getItem(key);
        if (!raw) {
            this.saveLogs(DEFAULT_LOGS);
            return [...DEFAULT_LOGS];
        }
        return JSON.parse(raw);
    },

    saveLogs(logs) {
        const key = STORAGE_KEYS.LOGS + this.getGroupPrefix();
        localStorage.setItem(key, JSON.stringify(logs));
    },

    addLog(log) {
        const logs = this.getLogs();
        log.id = 'L' + Date.now();
        logs.unshift(log);
        this.saveLogs(logs);
    },

    resetAll() {
        this.saveTasks(DEFAULT_TASKS);
        this.saveLogs(DEFAULT_LOGS);
    },

    // Tính toán các chỉ số KPI dựa trên tỷ trọng giá trị hợp đồng
    calculateKPIs() {
        const tasks = this.getTasks();
        let totalBudget = 0;
        let actualValue = 0;
        let criticalCount = 0;

        tasks.forEach(t => {
            const amount = Number(t.volume) * Number(t.price);
            totalBudget += amount;
            actualValue += amount * (Number(t.progress) / 100);
            if (t.critical && Number(t.progress) < 100) {
                criticalCount++;
            }
        });

        const overallProgress = totalBudget > 0 ? ((actualValue / totalBudget) * 100).toFixed(1) : 0;

        return {
            overallProgress,
            totalBudget,
            actualValue,
            criticalCount
        };
    }
};