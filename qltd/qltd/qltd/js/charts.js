const ChartModule = {
    scurveChart: null,

    renderSCurve() {
        const tasks = DataManager.getTasks();
        const ctx = document.getElementById('scurve-canvas').getContext('2d');

        if (tasks.length === 0) return;

        // Sắp xếp công tác theo ngày kết thúc để tính lũy kế sản lượng
        const sortedTasks = [...tasks].sort((a, b) => new Date(a.end) - new Date(b.end));

        const labels = [];
        const plannedCumulative = [];
        const actualCumulative = [];

        let sumPlan = 0;
        let sumActual = 0;

        sortedTasks.forEach(t => {
            const taskVal = (Number(t.volume) * Number(t.price)) / 1000000; // Đơn vị: Triệu VNĐ
            sumPlan += taskVal;
            sumActual += taskVal * (Number(t.progress) / 100);

            labels.push(`${t.end} (${t.code})`);
            plannedCumulative.push(Number(sumPlan.toFixed(2)));
            actualCumulative.push(Number(sumActual.toFixed(2)));
        });

        if (this.scurveChart) {
            this.scurveChart.destroy();
        }

        this.scurveChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Lũy kế Kế hoạch (Triệu VNĐ)',
                        data: plannedCumulative,
                        borderColor: '#1e40af',
                        backgroundColor: 'rgba(30, 64, 175, 0.1)',
                        borderWidth: 3,
                        tension: 0.3,
                        fill: true
                    },
                    {
                        label: 'Lũy kế Thực tế nghiệm thu (Triệu VNĐ)',
                        data: actualCumulative,
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.15)',
                        borderWidth: 3,
                        borderDash: [5, 5],
                        tension: 0.3,
                        fill: false
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    tooltip: {
                        mode: 'index',
                        intersect: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Giá trị lũy kế (Triệu VNĐ)'
                        }
                    }
                }
            }
        });
    }
};