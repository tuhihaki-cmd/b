const AUTH_STORAGE_KEY = 'construct_pro_users_v1';
const SESSION_STORAGE_KEY = 'construct_pro_current_session_v1';

const ROLE_LABELS = {
    'contractor': '👑 Chủ thầu / Chỉ huy trưởng',
    'qs': '📐 Kỹ sư QS (Khối lượng & Dự toán)',
    'site_engineer': '👷 Kỹ sư Hiện trường',
    'supervisor': '🔍 Tư vấn Giám sát (QA/QC)',
    'accountant': '💰 Kế toán Công trình'
};

const AuthModule = {
    // Lấy danh sách toàn bộ tài khoản
    getUsers() {
        const raw = localStorage.getItem(AUTH_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    },

    saveUsers(users) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(users));
    },

    getCurrentUser() {
        const raw = sessionStorage.getItem(SESSION_STORAGE_KEY) || localStorage.getItem(SESSION_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    },

    setSession(user) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    },

    logout() {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        location.reload();
    },

    // Sinh chuỗi ngẫu nhiên an toàn kết hợp timestamp chống trùng lặp 100%
    generateUniqueId(prefix, existingIds) {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Bỏ O, 0, I, 1 tránh nhìn nhầm
        let newId = '';
        do {
            let randomPart = '';
            for (let i = 0; i < 4; i++) {
                randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
            }
            const timePart = Date.now().toString(36).toUpperCase().slice(-3);
            newId = `${prefix}-${randomPart}-${timePart}`;
        } while (existingIds.includes(newId));
        return newId;
    },

    // Đăng ký tài khoản mới
    register({ fullName, username, password, role, projectName, inputContractorId }) {
        const users = this.getUsers();
        const cleanUsername = username.trim().toLowerCase();

        if (users.some(u => u.username === cleanUsername)) {
            return { success: false, message: 'Tên đăng nhập này đã tồn tại!' };
        }

        const existingUserIds = users.map(u => u.userId);
        const existingGroupIds = users.map(u => u.contractorId);

        const userId = this.generateUniqueId('USR', existingUserIds);
        let contractorId = '';
        let status = 'pending';
        let finalProjectName = '';

        if (role === 'contractor') {
            // Chủ thầu: Sinh mã nhóm riêng biệt không trùng lặp và tự động duyệt
            contractorId = this.generateUniqueId('CT', existingGroupIds);
            status = 'approved';
            finalProjectName = projectName.trim() || 'Dự án Xây dựng Mới';
        } else {
            // Nhân sự khác: Bắt buộc đối chiếu đúng Mã Chủ Thầu đang tồn tại
            const cleanGroupId = (inputContractorId || '').trim().toUpperCase();
            const owner = users.find(u => u.role === 'contractor' && u.contractorId === cleanGroupId);
            if (!owner) {
                return {
                    success: false,
                    message: 'Mã Chủ thầu không tồn tại! Vui lòng kiểm tra lại mã do Chủ thầu cung cấp.'
                };
            }
            contractorId = owner.contractorId;
            finalProjectName = owner.projectName;
            status = 'pending'; // Chờ chủ thầu duyệt
        }

        const newUser = {
            userId,
            fullName: fullName.trim(),
            username: cleanUsername,
            password,
            role,
            contractorId,
            projectName: finalProjectName,
            status,
            createdAt: new Date().toLocaleString('vi-VN')
        };

        users.push(newUser);
        this.saveUsers(users);

        return {
            success: true,
            user: newUser,
            message: role === 'contractor'
                ? `Đăng ký Chủ thầu thành công!\nMã ID cá nhân: ${userId}\nMã Nhóm Công Trình của bạn: ${contractorId}\n(Hãy gửi Mã Nhóm này cho kỹ sư/nhân sự để họ đăng ký vào dự án)`
                : `Đăng ký thành công!\nMã ID cá nhân của bạn: ${userId}\nTài khoản đang ở trạng thái CHỜ CHỦ THẦU (${contractorId}) PHÊ DUYỆT mới có thể truy cập.`
        };
    },

    // Đăng nhập & kiểm tra trạng thái duyệt
    login(username, password) {
        const users = this.getUsers();
        const cleanUsername = username.trim().toLowerCase();
        const user = users.find(u => u.username === cleanUsername && u.password === password);

        if (!user) {
            return { success: false, message: 'Sai tên đăng nhập hoặc mật khẩu!' };
        }

        if (user.status === 'pending') {
            return {
                success: false,
                message: `Tài khoản của bạn (ID: ${user.userId}) đang CHỜ CHỦ THẦU nhóm [${user.contractorId}] phê duyệt. Vui lòng liên hệ Chủ thầu để kích hoạt!`
            };
        }

        if (user.status === 'rejected') {
            return {
                success: false,
                message: `Yêu cầu tham gia nhóm [${user.contractorId}] của bạn đã bị Chủ thầu từ chối hoặc khóa quyền truy cập.`
            };
        }

        this.setSession(user);
        return { success: true, user };
    },

    // Lấy danh sách thành viên thuộc cùng nhóm Chủ thầu
    getTeamMembers(contractorId) {
        return this.getUsers().filter(u => u.contractorId === contractorId);
    },

    // Chủ thầu duyệt hoặc khóa thành viên
    updateMemberStatus(targetUserId, newStatus) {
        const currentUser = this.getCurrentUser();
        if (!currentUser || currentUser.role !== 'contractor') return;

        const users = this.getUsers();
        const updated = users.map(u => {
            if (u.userId === targetUserId && u.contractorId === currentUser.contractorId && u.role !== 'contractor') {
                return { ...u, status: newStatus };
            }
            return u;
        });
        this.saveUsers(updated);
    },

    // Render bảng quản lý nhân sự cho Chủ thầu
    renderTeamTable() {
        const currentUser = this.getCurrentUser();
        if (!currentUser) return;

        const tbody = document.getElementById('team-table-body');
        if (!tbody) return;

        const members = this.getTeamMembers(currentUser.contractorId);
        tbody.innerHTML = '';

        members.forEach(m => {
            const isOwner = m.role === 'contractor';
            let statusBadge = '';
            if (m.status === 'approved') statusBadge = '<span style="color:#10b981;font-weight:bold;">✅ Đã duyệt</span>';
            else if (m.status === 'pending') statusBadge = '<span style="color:#f59e0b;font-weight:bold;">⏳ Chờ duyệt</span>';
            else statusBadge = '<span style="color:#ef4444;font-weight:bold;">⛔ Đã khóa</span>';

            let actionHtml = '<small class="subtitle">Quản trị viên nhóm</small>';
            if (!isOwner && currentUser.role === 'contractor') {
                actionHtml = `
                    ${m.status !== 'approved' ? `<button class="btn btn-success" style="padding:5px 10px;font-size:0.8rem;" onclick="AuthModule.handleApprove('${m.userId}', 'approved')">Duyệt vào nhóm</button>` : ''}
                    ${m.status !== 'rejected' ? `<button class="btn btn-danger" style="padding:5px 10px;font-size:0.8rem;margin-left:4px;" onclick="AuthModule.handleApprove('${m.userId}', 'rejected')">Khóa / Từ chối</button>` : ''}
                `;
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><code><strong>${m.userId}</strong></code></td>
                <td><strong>${m.fullName}</strong> <br><small class="subtitle">@${m.username}</small></td>
                <td>${ROLE_LABELS[m.role] || m.role}</td>
                <td>${m.createdAt}</td>
                <td>${statusBadge}</td>
                <td>${actionHtml}</td>
            `;
            tbody.appendChild(tr);
        });
    },

    handleApprove(userId, status) {
        this.updateMemberStatus(userId, status);
        this.renderTeamTable();
    },

    // Khởi tạo giao diện Đăng nhập / Đăng ký
    initAuthUI(onAuthenticatedCallback) {
        const authScreen = document.getElementById('auth-screen');
        const appContainer = document.getElementById('main-app-container');
        const currentUser = this.getCurrentUser();

        // Kiểm tra lại trạng thái mới nhất từ danh sách user (phòng trường hợp vừa bị chủ thầu khóa)
        if (currentUser) {
            const freshUser = this.getUsers().find(u => u.userId === currentUser.userId);
            if (freshUser && freshUser.status === 'approved') {
                authScreen.style.display = 'none';
                appContainer.style.display = 'flex';
                this.applyUserToDashboard(freshUser);
                if (onAuthenticatedCallback) onAuthenticatedCallback();
                return;
            }
        }

        // Chưa đăng nhập -> Hiện màn hình Auth
        authScreen.style.display = 'flex';
        appContainer.style.display = 'none';

        // Chuyển tab Đăng nhập / Đăng ký
        document.querySelectorAll('.auth-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.auth-tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const mode = btn.dataset.authMode;
                document.getElementById('login-form').style.display = mode === 'login' ? 'block' : 'none';
                document.getElementById('register-form').style.display = mode === 'register' ? 'block' : 'none';
            });
        });

        // Ẩn/hiện ô nhập Mã Chủ Thầu hoặc Tên Dự Án tùy theo Vai trò đăng ký
        const roleSelect = document.getElementById('reg-role');
        const contractorProjectBox = document.getElementById('contractor-project-group');
        const joinGroupBox = document.getElementById('join-contractor-group');

        roleSelect.addEventListener('change', () => {
            if (roleSelect.value === 'contractor') {
                contractorProjectBox.style.display = 'block';
                joinGroupBox.style.display = 'none';
                document.getElementById('reg-contractor-id').required = false;
            } else {
                contractorProjectBox.style.display = 'none';
                joinGroupBox.style.display = 'block';
                document.getElementById('reg-contractor-id').required = true;
            }
        });

        // Xử lý Đăng ký
        document.getElementById('register-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const res = this.register({
                fullName: document.getElementById('reg-fullname').value,
                username: document.getElementById('reg-username').value,
                password: document.getElementById('reg-password').value,
                role: roleSelect.value,
                projectName: document.getElementById('reg-project-name').value,
                inputContractorId: document.getElementById('reg-contractor-id').value
            });

            alert(res.message);
            if (res.success) {
                document.getElementById('register-form').reset();
                roleSelect.dispatchEvent(new Event('change'));
                // Chuyển sang tab đăng nhập & điền sẵn username
                document.querySelector('[data-auth-mode="login"]').click();
                document.getElementById('login-username').value = res.user.username;
            }
        });

        // Xử lý Đăng nhập
        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const res = this.login(
                document.getElementById('login-username').value,
                document.getElementById('login-password').value
            );

            if (!res.success) {
                alert(res.message);
                return;
            }

            authScreen.style.display = 'none';
            appContainer.style.display = 'flex';
            this.applyUserToDashboard(res.user);
            if (onAuthenticatedCallback) onAuthenticatedCallback();
        });
    },

    // Đổ thông tin định danh tài khoản & phân quyền lên giao diện chính
    applyUserToDashboard(user) {
        document.getElementById('project-title-display').textContent = `Dự án: ${user.projectName}`;
        document.getElementById('user-badge-name').textContent = user.fullName;
        document.getElementById('user-badge-role').textContent = ROLE_LABELS[user.role] || user.role;
        document.getElementById('user-badge-uid').textContent = user.userId;
        document.getElementById('user-badge-cid').textContent = user.contractorId;

        // Nút copy nhanh Mã Chủ Thầu
        document.getElementById('btn-copy-cid').onclick = () => {
            navigator.clipboard.writeText(user.contractorId);
            alert(`Đã sao chép Mã Nhóm Chủ Thầu: ${user.contractorId}`);
        };

        document.getElementById('btn-logout').onclick = () => this.logout();

        // Phân quyền hiển thị theo vị trí công việc:
        // Chỉ Chủ thầu mới thấy nút Duyệt nhân sự nổi bật (nhân sự khác chỉ xem danh sách thành viên)
        const teamNavBtn = document.getElementById('nav-btn-team');
        if (user.role === 'contractor') {
            teamNavBtn.innerHTML = '👥 Duyệt Nhân Sự & Nhóm';
        } else {
            teamNavBtn.innerHTML = '👥 Thành Viên Dự Án';
        }

        // Tư vấn giám sát (supervisor) chỉ xem tiến độ & ghi nhật ký, ẩn nút sửa dự toán/thêm công tác
        if (user.role === 'supervisor') {
            document.getElementById('btn-open-import-modal').style.display = 'none';
            document.getElementById('btn-open-task-modal').style.display = 'none';
        }

        this.renderTeamTable();
    }
};