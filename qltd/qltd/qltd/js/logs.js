const LogsModule = {
    init() {
        const form = document.getElementById('log-form');
        const dateInput = document.getElementById('log-date');
        dateInput.value = new Date().toISOString().split('T')[0];

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            DataManager.addLog({
                date: dateInput.value,
                weather: document.getElementById('log-weather').value,
                manpower: document.getElementById('log-manpower').value,
                note: document.getElementById('log-note').value
            });
            form.reset();
            dateInput.value = new Date().toISOString().split('T')[0];
            this.render();
        });

        this.render();
    },

    render() {
        const logs = DataManager.getLogs();
        const container = document.getElementById('logs-list');
        container.innerHTML = '';

        if (logs.length === 0) {
            container.innerHTML = '<p class="subtitle">Chưa có nhật ký nào được ghi nhận.</p>';
            return;
        }

        logs.forEach(log => {
            const div = document.createElement('div');
            div.className = 'log-item';
            div.innerHTML = `
                <div class="log-item-header">
                    <strong>📅 Ngày: ${log.date}</strong>
                    <span>${log.weather}</span>
                </div>
                <p style="font-size: 0.85rem; margin-bottom: 4px;"><strong>👷 Nguồn lực:</strong> ${log.manpower}</p>
                <p style="font-size: 0.9rem;">${log.note}</p>
            `;
            container.appendChild(div);
        });
    }
};