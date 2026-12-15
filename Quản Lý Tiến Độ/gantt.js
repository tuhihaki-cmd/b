const GanttModule = {
    instance: null,
    currentMode: 'Day',

    render(onDataChangeCallback) {
        const tasks = DataManager.getTasks();
        const container = document.getElementById('gantt-chart');
        container.innerHTML = '';

        if (tasks.length === 0) return;

        const ganttTasks = tasks.map(t => ({
            id: t.id,
            name: `[${t.code}] ${t.name} (${t.progress}%)`,
            start: t.start,
            end: t.end,
            progress: Number(t.progress),
            dependencies: t.dependencies,
            custom_class: t.critical ? 'bar-critical' : ''
        }));

        this.instance = new Gantt('#gantt-chart', ganttTasks, {
            view_mode: this.currentMode,
            date_format: 'YYYY-MM-DD',
            language: 'en',
            // Kéo thả thanh tiến độ trên Gantt tự cập nhật ngày
            on_date_change: (task, start, end) => {
                const formatDate = (d) => d.toISOString().split('T')[0];
                DataManager.updateTask({
                    id: task.id,
                    start: formatDate(start),
                    end: formatDate(end)
                });
                if (onDataChangeCallback) onDataChangeCallback();
            },
            // Kéo thanh phần trăm trên Gantt tự cập nhật tiến độ
            on_progress_change: (task, progress) => {
                DataManager.updateTask({
                    id: task.id,
                    progress: Math.round(progress)
                });
                if (onDataChangeCallback) onDataChangeCallback();
            }
        });
    },

    changeViewMode(mode) {
        this.currentMode = mode;
        if (this.instance) {
            this.instance.change_view_mode(mode);
        }
    }
};