document.addEventListener('DOMContentLoaded', () => {
    // --- STATO GLOBALE ---
    const daysOfWeek = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì"]; // Settimana scolastica
    let data = { subjects: {} };
    let currentView = 'user';
    let userSubView = 'daily';
    let currentSuppliesDayIndex = new Date().getDay() - 1;
    if (currentSuppliesDayIndex < 0 || currentSuppliesDayIndex > 4) currentSuppliesDayIndex = 0;
    let selectedSubject = null;

    // --- SELETTORI UI ---
    const userView = document.getElementById('user-view'), adminView = document.getElementById('admin-view');
    const dailyViewContent = document.getElementById('daily-view-content'), weeklyViewContent = document.getElementById('weekly-view-content');
    const subjectEditor = document.getElementById('admin-subject-editor');

    // --- GESTIONE DATI (File .txt) ---
    const exportDataToFile = () => {
        const dataStr = JSON.stringify(data, null, 2);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([dataStr], { type: 'text/plain' }));
        a.download = 'MATERIALI.txt';
        a.click();
        URL.revokeObjectURL(a.href);
    };

    const importDataFromFile = (event) => {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const importedData = JSON.parse(e.target.result);
                if (importedData && typeof importedData.subjects === 'object') {
                    data = importedData;
                    selectedSubject = null;
                    alert("Dati caricati con successo!");
                    renderCurrentView();
                } else throw new Error("Formato file non valido.");
            } catch (error) { alert(`Errore: ${error.message}`); }
        };
        reader.readAsText(file);
        event.target.value = '';
    };

    // --- GESTIONE VISTE ---
    const switchView = (view) => { currentView = view; renderCurrentView(); };
    const renderCurrentView = () => {
        userView.classList.toggle('hidden', currentView !== 'user');
        adminView.classList.toggle('hidden', currentView !== 'admin');
        document.getElementById('user-view-btn').classList.toggle('active', currentView === 'user');
        document.getElementById('admin-view-btn').classList.toggle('active', currentView === 'admin');
        if (currentView === 'user') renderUserView();
        else renderAdminPanel();
    };

    // --- VISTA UTENTE ---
    const renderUserView = () => {
        dailyViewContent.classList.toggle('hidden', userSubView !== 'daily');
        weeklyViewContent.classList.toggle('hidden', userSubView !== 'weekly');
        document.getElementById('daily-view-btn').classList.toggle('active', userSubView === 'daily');
        document.getElementById('weekly-view-btn').classList.toggle('active', userSubView === 'weekly');
        if (userSubView === 'daily') renderDailyView();
        else renderWeeklyView();
    };

    const renderDailyView = () => {
        const day = daysOfWeek[currentSuppliesDayIndex];
        document.getElementById('current-day-display').textContent = day;
        const displayArea = document.getElementById('supplies-display-area');
        const subjectsToday = Object.keys(data.subjects).filter(name => data.subjects[name].days.includes(day));
        
        if (subjectsToday.length === 0) {
            displayArea.innerHTML = `<p>Nessuna materia in programma per ${day.toLowerCase()}. Riposo!</p>`;
            return;
        }
        
        displayArea.innerHTML = subjectsToday.map(subjectName => {
            const subject = data.subjects[subjectName];
            const materialsForDay = subject.materials.filter((_, index) => subject.schedule?.[day]?.[index]);
            if (materialsForDay.length === 0) return '';

            const materialsHTML = materialsForDay.map(mat => `
                <li class="material-item">
                    ${mat.imageUrl ? `<img src="${mat.imageUrl}" alt="${mat.name}">` : ''}
                    <span>${mat.name}</span>
                </li>`).join('');
            return `<div class="subject-card"><h4>${subjectName}</h4><ul class="materials-grid">${materialsHTML}</ul></div>`;
        }).join('');

        if (displayArea.innerHTML.trim() === '') {
            displayArea.innerHTML = `<p>Nessun materiale specifico da portare per le lezioni di oggi!</p>`;
        }
    };

    const renderWeeklyView = () => {
        const container = document.getElementById('weekly-schedule-container');
        let tableHTML = `<table id="weekly-schedule-table"><thead><tr><th>Materiale</th>${daysOfWeek.map(d => `<th>${d}</th>`).join('')}</tr></thead><tbody>`;
        
        Object.keys(data.subjects).forEach(subjectName => {
            const subject = data.subjects[subjectName];
            if (subject.materials.length === 0) return;

            tableHTML += `<tr class="subject-group-header"><td colspan="${daysOfWeek.length + 1}">${subjectName}</td></tr>`;
            subject.materials.forEach((material, matIndex) => {
                tableHTML += `<tr><td>${material.name}</td>`;
                daysOfWeek.forEach(day => {
                    const isNeeded = subject.days.includes(day) && subject.schedule?.[day]?.[matIndex];
                    tableHTML += `<td class="check-mark">${isNeeded ? '✔️' : ''}</td>`;
                });
                tableHTML += `</tr>`;
            });
        });
        container.innerHTML = tableHTML + `</tbody></table>`;
    };

    // --- VISTA ADMIN ---
    const renderAdminPanel = () => {
        document.getElementById('admin-subjects-list').innerHTML = Object.keys(data.subjects).map(name =>
            `<li data-subject="${name}" class="${name === selectedSubject ? 'selected' : ''}">${name}</li>`
        ).join('');
        
        subjectEditor.classList.toggle('hidden', !selectedSubject || !data.subjects[selectedSubject]);
        if (selectedSubject && data.subjects[selectedSubject]) renderSubjectEditor(selectedSubject);
    };

    const renderSubjectEditor = (subjectName) => {
        const subject = data.subjects[subjectName];
        document.getElementById('editor-title').textContent = `Modifica: ${subjectName}`;
        document.getElementById('subject-name-input').value = subjectName;
        document.getElementById('subject-days-checkboxes').innerHTML = daysOfWeek.map(day =>
            `<label><input type="checkbox" value="${day}" ${subject.days.includes(day) ? 'checked' : ''}> ${day}</label>`
        ).join('');
        document.getElementById('materials-list').innerHTML = subject.materials.map((mat, index) =>
            `<div class="material-admin-item"><span>${mat.name}</span><button class="danger no-print" data-index="${index}">Rimuovi</button></div>`
        ).join('');
        renderAdminScheduleGrid(subjectName);
    };

    const renderAdminScheduleGrid = (subjectName) => {
        const subject = data.subjects[subjectName];
        const container = document.getElementById('admin-schedule-grid-container');
        if (subject.days.length === 0 || subject.materials.length === 0) {
            container.innerHTML = `<p>Aggiungi giorni e materiali per creare una pianificazione.</p>`;
            return;
        }
        let gridHTML = `<table id="admin-schedule-grid"><thead><tr><th>Materiale</th>${subject.days.map(d => `<th>${d}</th>`).join('')}</tr></thead><tbody>`;
        subject.materials.forEach((material, matIndex) => {
            gridHTML += `<tr><td>${material.name}</td>`;
            subject.days.forEach(day => {
                const isChecked = subject.schedule?.[day]?.[matIndex];
                gridHTML += `<td><input type="checkbox" data-day="${day}" data-mat-index="${matIndex}" ${isChecked ? 'checked' : ''}></td>`;
            });
            gridHTML += `</tr>`;
        });
        container.innerHTML = gridHTML + `</tbody></table>`;
    };
    
    // --- SINCRONIZZAZIONE DATI ADMIN ---
    const syncScheduleOnMaterialChange = (subjectName) => {
        const subject = data.subjects[subjectName];
        const numMaterials = subject.materials.length;
        subject.days.forEach(day => {
            if (!subject.schedule[day] || subject.schedule[day].length !== numMaterials) {
                const oldSchedule = subject.schedule[day] || [];
                subject.schedule[day] = Array(numMaterials).fill(false).map((val, i) => oldSchedule[i] || val);
            }
        });
    };

    // --- EVENT LISTENERS ---
    const setupListeners = () => {
        // Navigazione
        document.getElementById('user-view-btn').addEventListener('click', () => switchView('user'));
        document.getElementById('admin-view-btn').addEventListener('click', () => { selectedSubject = null; switchView('admin'); });
        document.getElementById('daily-view-btn').addEventListener('click', () => { userSubView = 'daily'; renderUserView(); });
        document.getElementById('weekly-view-btn').addEventListener('click', () => { userSubView = 'weekly'; renderUserView(); });
        document.getElementById('prev-day-btn').addEventListener('click', () => { currentSuppliesDayIndex = (currentSuppliesDayIndex - 1 + daysOfWeek.length) % daysOfWeek.length; renderDailyView(); });
        document.getElementById('next-day-btn').addEventListener('click', () => { currentSuppliesDayIndex = (currentSuppliesDayIndex + 1) % daysOfWeek.length; renderDailyView(); });
        
        // File e Stampa
        document.getElementById('export-data-btn').addEventListener('click', exportDataToFile);
        document.getElementById('import-file-input').addEventListener('change', importDataFromFile);
        document.getElementById('print-btn').addEventListener('click', () => window.print());

        // Admin: Lista Materie
        document.getElementById('admin-subjects-list').addEventListener('click', (e) => {
             if (e.target.tagName === 'LI') { selectedSubject = e.target.dataset.subject; renderAdminPanel(); }
        });
        document.getElementById('add-new-subject-btn').addEventListener('click', () => {
            const name = prompt("Nome nuova materia:");
            if (name && !data.subjects[name]) {
                data.subjects[name] = { days: [], materials: [], schedule: {} };
                selectedSubject = name;
                renderAdminPanel();
            } else if (name) alert("Materia già esistente.");
        });
        document.getElementById('delete-subject-btn').addEventListener('click', () => {
            if (selectedSubject && confirm(`Eliminare "${selectedSubject}"?`)) {
                delete data.subjects[selectedSubject];
                selectedSubject = null;
                renderAdminPanel();
            }
        });

        // Admin: Editor Materia
        document.getElementById('save-days-btn').addEventListener('click', () => {
            if (!selectedSubject) return;
            const newName = document.getElementById('subject-name-input').value.trim();
            if (!newName) { alert("Il nome non può essere vuoto."); return; }

            const subject = data.subjects[selectedSubject];
            const newDays = Array.from(document.querySelectorAll('#subject-days-checkboxes input:checked')).map(cb => cb.value);
            subject.days = newDays;
            
            Object.keys(subject.schedule).forEach(day => { if(!newDays.includes(day)) delete subject.schedule[day]; });
            newDays.forEach(day => { if(!subject.schedule[day]) subject.schedule[day] = []; });

            if (newName !== selectedSubject) {
                data.subjects[newName] = subject;
                delete data.subjects[selectedSubject];
                selectedSubject = newName;
            }
            syncScheduleOnMaterialChange(selectedSubject);
            renderAdminPanel();
        });
        document.getElementById('add-material-btn').addEventListener('click', () => {
            if (!selectedSubject) return;
            const nameInput = document.getElementById('new-material-name'), imageInput = document.getElementById('new-material-image');
            if (nameInput.value.trim()) {
                data.subjects[selectedSubject].materials.push({ name: nameInput.value.trim(), imageUrl: imageInput.value.trim() });
                syncScheduleOnMaterialChange(selectedSubject);
                renderSubjectEditor(selectedSubject);
                nameInput.value = ''; imageInput.value = '';
            }
        });
        document.getElementById('materials-list').addEventListener('click', (e) => {
            if (e.target.classList.contains('danger')) {
                data.subjects[selectedSubject].materials.splice(parseInt(e.target.dataset.index, 10), 1);
                syncScheduleOnMaterialChange(selectedSubject);
                renderSubjectEditor(selectedSubject);
            }
        });
        
        document.getElementById('save-schedule-btn').addEventListener('click', () => {
            if (!selectedSubject) return;
            
            const scheduleGrid = document.getElementById('admin-schedule-grid');
            if (!scheduleGrid) {
                alert("Nessuna pianificazione da salvare. Assicurati di aver definito giorni e materiali.");
                return;
            }

            const checkboxes = scheduleGrid.querySelectorAll('input[type="checkbox"]');
            checkboxes.forEach(box => {
                const { day, matIndex } = box.dataset;
                if (!data.subjects[selectedSubject].schedule[day]) {
                     data.subjects[selectedSubject].schedule[day] = [];
                }
                data.subjects[selectedSubject].schedule[day][parseInt(matIndex, 10)] = box.checked;
            });

            alert("Pianificazione salvata con successo!");
            renderAdminScheduleGrid(selectedSubject);
        });
    };

    // --- AVVIO ---
    setupListeners();
    switchView('user');
});