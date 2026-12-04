/**
 * Annual Work Hours Calendar - Project Utilization Monitoring
 * Client-Side Application (No Server Required)
 */

(function () {
  'use strict';

  // ==========================================================================
  // Constants & Initial State
  // ==========================================================================
  const STORAGE_KEY_DATA = 'pum_calendar_data_v1';
  const STORAGE_KEY_SETTINGS = 'pum_calendar_settings_v1';
  const STORAGE_KEY_HOLIDAYS = 'pum_calendar_holidays_v1';

  // Common Public Holidays Template
  const DEFAULT_COMMON_HOLIDAYS = [
    { id: 'h_new_year', name: "New Year's Day", monthDay: '01-01', recurring: true, paidHours: 8 },
    { id: 'h_mlk', name: 'Martin Luther King Jr. Day', date: '2025-01-20', recurring: false, paidHours: 8 },
    { id: 'h_presidents', name: "Presidents' Day", date: '2025-02-17', recurring: false, paidHours: 8 },
    { id: 'h_memorial', name: 'Memorial Day', date: '2025-05-26', recurring: false, paidHours: 8 },
    { id: 'h_juneteenth', name: 'Juneteenth', monthDay: '06-19', recurring: true, paidHours: 8 },
    { id: 'h_independence', name: 'Independence Day', monthDay: '07-04', recurring: true, paidHours: 8 },
    { id: 'h_labor', name: 'Labor Day', date: '2025-09-01', recurring: false, paidHours: 8 },
    { id: 'h_columbus', name: 'Columbus / Indigenous Peoples Day', date: '2025-10-13', recurring: false, paidHours: 8 },
    { id: 'h_veterans', name: 'Veterans Day', monthDay: '11-11', recurring: true, paidHours: 8 },
    { id: 'h_thanksgiving', name: 'Thanksgiving Day', date: '2025-11-27', recurring: false, paidHours: 8 },
    { id: 'h_christmas', name: 'Christmas Day', monthDay: '12-25', recurring: true, paidHours: 8 }
  ];

  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const WEEKDAYS_ISO = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const WEEKDAYS_SUN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Default Settings
  const defaultSettings = {
    standardDailyHours: 8,
    weekStart: 1, // 1 = Monday (ISO), 0 = Sunday
    hourlyRate: 0,
    theme: 'dark'
  };

  // App State
  let state = {
    currentYear: new Date().getFullYear(),
    entries: {}, // Key: 'YYYY-MM-DD', Value: { hours: 8, status: 'work', note: '' }
    holidays: [], // Array of { id, name, date, monthDay, recurring, paidHours }
    settings: { ...defaultSettings },
    activeModalDate: null // 'YYYY-MM-DD'
  };

  // ==========================================================================
  // LocalStorage Helpers
  // ==========================================================================
  function loadFromStorage() {
    try {
      const storedSettings = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (storedSettings) {
        state.settings = { ...defaultSettings, ...JSON.parse(storedSettings) };
      }

      const storedData = localStorage.getItem(STORAGE_KEY_DATA);
      if (storedData) {
        state.entries = JSON.parse(storedData);
      }

      const storedHolidays = localStorage.getItem(STORAGE_KEY_HOLIDAYS);
      if (storedHolidays) {
        state.holidays = JSON.parse(storedHolidays);
      } else {
        // Initialize with default common holidays
        state.holidays = [...DEFAULT_COMMON_HOLIDAYS];
        saveHolidaysToStorage();
      }
    } catch (e) {
      console.error('Error loading data from localStorage:', e);
    }
  }

  function saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(state.entries));
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(state.settings));
    } catch (e) {
      console.error('Error saving data to localStorage:', e);
      showToast('⚠️ Storage limit reached or error saving data.');
    }
  }

  function saveHolidaysToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY_HOLIDAYS, JSON.stringify(state.holidays));
    } catch (e) {
      console.error('Error saving holidays to localStorage:', e);
    }
  }

  // ==========================================================================
  // Holiday Utilities
  // ==========================================================================
  function getHolidayForDate(dateKey) {
    if (!state.holidays || state.holidays.length === 0) return null;
    const [, mm, dd] = dateKey.split('-');
    const monthDay = `${mm}-${dd}`;

    return state.holidays.find(h => {
      if (h.recurring && h.monthDay === monthDay) return true;
      if (h.date === dateKey) return true;
      return false;
    }) || null;
  }

  function getHolidaysForYear(year) {
    if (!state.holidays) return [];
    return state.holidays.filter(h => {
      if (h.recurring) return true;
      if (h.date && h.date.startsWith(`${year}-`)) return true;
      return false;
    });
  }

  // ==========================================================================
  // Date Utilities
  // ==========================================================================
  function formatDateKey(year, month, day) {
    const mm = String(month + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }

  function getFirstDayOffset(year, month, weekStart) {
    const day = new Date(year, month, 1).getDay(); // 0 is Sunday
    if (weekStart === 1) {
      // Monday = 0, ..., Sunday = 6
      return (day + 6) % 7;
    }
    return day; // Sunday = 0, ..., Saturday = 6
  }

  function isWeekendDay(date, weekStart) {
    const day = date.getDay();
    return day === 0 || day === 6; // Sunday or Saturday
  }

  function getTodayKey() {
    const now = new Date();
    return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function addDaysToKey(dateKey, delta) {
    const date = parseDateKey(dateKey);
    date.setDate(date.getDate() + delta);
    return formatDateKey(date.getFullYear(), date.getMonth(), date.getDate());
  }

  // ==========================================================================
  // Heatmap & Status Styling Helpers
  // ==========================================================================
  function getHeatLevel(hours, standardHours) {
    if (!hours || hours <= 0) return '0';
    if (hours < standardHours * 0.5) return 'low'; // < 4h
    if (hours < standardHours) return 'med';       // 4h - 7.5h
    if (hours === standardHours) return 'std';     // 8h
    return 'high';                                // > 8h (OT)
  }

  // ==========================================================================
  // DOM Elements
  // ==========================================================================
  const currentYearDisplay = document.getElementById('currentYearDisplay');
  const prevYearBtn = document.getElementById('prevYearBtn');
  const nextYearBtn = document.getElementById('nextYearBtn');
  const currentYearBtn = document.getElementById('currentYearBtn');
  const calendarGrid = document.getElementById('calendarGrid');

  // Stats DOM
  const statTotalHours = document.getElementById('statTotalHours');
  const statAvgDaily = document.getElementById('statAvgDaily');
  const statTotalDays = document.getElementById('statTotalDays');
  const statWorkdaysTarget = document.getElementById('statWorkdaysTarget');
  const statUtilization = document.getElementById('statUtilization');
  const utilizationProgressBar = document.getElementById('utilizationProgressBar');
  const statTargetProgress = document.getElementById('statTargetProgress');
  const statOvertimeHours = document.getElementById('statOvertimeHours');
  const statLeaveDays = document.getElementById('statLeaveDays');
  const statSickDays = document.getElementById('statSickDays');
  const statHolidays = document.getElementById('statHolidays');

  // Summary table DOM
  const toggleMonthlySummary = document.getElementById('toggleMonthlySummary');
  const toggleSummaryBtn = document.getElementById('toggleSummaryBtn');
  const monthlySummaryContainer = document.getElementById('monthlySummaryContainer');
  const monthlySummaryBody = document.getElementById('monthlySummaryBody');

  // Modal DOM
  const dayModal = document.getElementById('dayModal');
  const modalDateTitle = document.getElementById('modalDateTitle');
  const modalDaySubtitle = document.getElementById('modalDaySubtitle');
  const modalHoursInput = document.getElementById('modalHoursInput');
  const modalNoteInput = document.getElementById('modalNoteInput');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const modalSaveBtn = document.getElementById('modalSaveBtn');
  const modalClearBtn = document.getElementById('modalClearBtn');
  const modalPrevDayBtn = document.getElementById('modalPrevDayBtn');
  const modalNextDayBtn = document.getElementById('modalNextDayBtn');
  const modalHolidayBanner = document.getElementById('modalHolidayBanner');
  const modalHolidayName = document.getElementById('modalHolidayName');
  const modalApplyHolidayHoursBtn = document.getElementById('modalApplyHolidayHoursBtn');

  // Holidays Modal DOM
  const holidaysBtn = document.getElementById('holidaysBtn');
  const holidaysCountBadge = document.getElementById('holidaysCountBadge');
  const holidaysModal = document.getElementById('holidaysModal');
  const holidaysYearSpan = document.getElementById('holidaysYearSpan');
  const holidayDateInput = document.getElementById('holidayDateInput');
  const holidayNameInput = document.getElementById('holidayNameInput');
  const holidayPaidHoursSelect = document.getElementById('holidayPaidHoursSelect');
  const holidayRecurringInput = document.getElementById('holidayRecurringInput');
  const addHolidayBtn = document.getElementById('addHolidayBtn');
  const holidaysListCount = document.getElementById('holidaysListCount');
  const holidaysListContainer = document.getElementById('holidaysListContainer');
  const loadUsHolidaysBtn = document.getElementById('loadUsHolidaysBtn');
  const clearAllHolidaysBtn = document.getElementById('clearAllHolidaysBtn');
  const closeHolidaysModalBtn = document.getElementById('closeHolidaysModalBtn');
  const doneHolidaysBtn = document.getElementById('doneHolidaysBtn');
  const exportHolidaysJsonBtn = document.getElementById('exportHolidaysJsonBtn');
  const importHolidaysJsonBtn = document.getElementById('importHolidaysJsonBtn');
  const importHolidaysFileInput = document.getElementById('importHolidaysFileInput');

  // Batch Fill DOM
  const batchFillBtn = document.getElementById('batchFillBtn');
  const batchModal = document.getElementById('batchModal');
  const closeBatchModalBtn = document.getElementById('closeBatchModalBtn');
  const cancelBatchBtn = document.getElementById('cancelBatchBtn');
  const applyBatchBtn = document.getElementById('applyBatchBtn');
  const batchScopeMonth = document.getElementById('batchScopeMonth');
  const batchScopeYear = document.getElementById('batchScopeYear');
  const batchScopeCustom = document.getElementById('batchScopeCustom');
  const batchMonthSelectGroup = document.getElementById('batchMonthSelectGroup');
  const batchCustomRangeGroup = document.getElementById('batchCustomRangeGroup');
  const batchMonthSelect = document.getElementById('batchMonthSelect');
  const batchStartDate = document.getElementById('batchStartDate');
  const batchEndDate = document.getElementById('batchEndDate');
  const batchHoursInput = document.getElementById('batchHoursInput');
  const batchStatusSelect = document.getElementById('batchStatusSelect');
  const batchNoteInput = document.getElementById('batchNoteInput');
  const batchOverwrite = document.getElementById('batchOverwrite');

  // Settings DOM
  const settingsBtn = document.getElementById('settingsBtn');
  const settingsModal = document.getElementById('settingsModal');
  const closeSettingsModalBtn = document.getElementById('closeSettingsModalBtn');
  const saveSettingsBtn = document.getElementById('saveSettingsBtn');
  const settingStandardDailyHours = document.getElementById('settingStandardDailyHours');
  const settingWeekStart = document.getElementById('settingWeekStart');
  const settingHourlyRate = document.getElementById('settingHourlyRate');
  const clearCurrentYearBtn = document.getElementById('clearCurrentYearBtn');
  const resetAllDataBtn = document.getElementById('resetAllDataBtn');

  // Theme & Export DOM
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIconSun = document.getElementById('themeIconSun');
  const themeIconMoon = document.getElementById('themeIconMoon');
  const exportDropdownBtn = document.getElementById('exportDropdownBtn');
  const exportMenu = document.getElementById('exportMenu');
  const exportCsvBtn = document.getElementById('exportCsvBtn');
  const exportJsonBtn = document.getElementById('exportJsonBtn');
  const importBtn = document.getElementById('importBtn');
  const importFileInput = document.getElementById('importFileInput');
  const printBtn = document.getElementById('printBtn');
  const toast = document.getElementById('toast');

  let batchScopeMode = 'month'; // 'month' | 'year' | 'custom'

  // ==========================================================================
  // Calendar Render Engine
  // ==========================================================================
  function renderCalendar() {
    currentYearDisplay.textContent = state.currentYear;
    calendarGrid.innerHTML = '';

    const todayKey = getTodayKey();
    const weekStart = state.settings.weekStart;
    const weekdays = weekStart === 1 ? WEEKDAYS_ISO : WEEKDAYS_SUN;
    const stdHours = Number(state.settings.standardDailyHours) || 8;

    for (let month = 0; month < 12; month++) {
      const monthCard = document.createElement('div');
      monthCard.className = 'month-card';

      // Month Header
      const monthHeader = document.createElement('div');
      monthHeader.className = 'month-header';

      const monthTitle = document.createElement('h3');
      monthTitle.className = 'month-title';
      monthTitle.textContent = MONTH_NAMES[month];

      const monthStats = document.createElement('div');
      monthStats.className = 'month-stats';

      const monthHoursBadge = document.createElement('span');
      monthHoursBadge.className = 'month-hours-badge';
      monthHoursBadge.id = `month-badge-${month}`;
      monthHoursBadge.textContent = '0h';

      monthStats.appendChild(monthHoursBadge);
      monthHeader.appendChild(monthTitle);
      monthHeader.appendChild(monthStats);
      monthCard.appendChild(monthHeader);

      // Weekday Header Row
      const weekdaysRow = document.createElement('div');
      weekdaysRow.className = 'weekdays-row';
      weekdays.forEach((dayName, idx) => {
        const dayHeader = document.createElement('div');
        dayHeader.textContent = dayName;
        // Weekend styling in header
        if (weekStart === 1 && (idx === 5 || idx === 6)) {
          dayHeader.classList.add('weekend-header');
        } else if (weekStart === 0 && (idx === 0 || idx === 6)) {
          dayHeader.classList.add('weekend-header');
        }
        weekdaysRow.appendChild(dayHeader);
      });
      monthCard.appendChild(weekdaysRow);

      // Days Grid
      const daysGrid = document.createElement('div');
      daysGrid.className = 'days-grid';

      const firstOffset = getFirstDayOffset(state.currentYear, month, weekStart);
      const totalDays = getDaysInMonth(state.currentYear, month);

      // Blank prefix cells
      for (let b = 0; b < firstOffset; b++) {
        const blankCell = document.createElement('div');
        blankCell.className = 'day-cell empty';
        daysGrid.appendChild(blankCell);
      }

      let monthTotalHours = 0;
      let monthWorkDays = 0;

      // Actual days
      for (let day = 1; day <= totalDays; day++) {
        const dateKey = formatDateKey(state.currentYear, month, day);
        const dateObj = new Date(state.currentYear, month, day);
        const isWeekend = isWeekendDay(dateObj, weekStart);
        const entry = state.entries[dateKey];
        const holiday = getHolidayForDate(dateKey);

        const dayCell = document.createElement('div');
        dayCell.className = 'day-cell';
        dayCell.dataset.date = dateKey;

        if (isWeekend) dayCell.classList.add('weekend');
        if (dateKey === todayKey) dayCell.classList.add('today');

        let hours = 0;
        let status = 'work';
        let note = '';

        if (entry) {
          hours = Number(entry.hours) || 0;
          status = entry.status || 'work';
          note = entry.note || '';
        } else if (holiday) {
          // Default unlogged holiday day
          status = 'holiday';
        }

        if (hours > 0) {
          monthTotalHours += hours;
          if (status === 'work') monthWorkDays++;
        }

        const heat = getHeatLevel(hours, stdHours);
        dayCell.setAttribute('data-heat', heat);

        // Apply dedicated status cell colors
        if (status === 'leave') {
          dayCell.classList.add('day-leave');
          dayCell.setAttribute('data-status', 'leave');
        } else if (status === 'sick') {
          dayCell.classList.add('day-sick');
          dayCell.setAttribute('data-status', 'sick');
        } else if (status === 'holiday') {
          dayCell.classList.add('day-holiday');
          dayCell.setAttribute('data-status', 'holiday');
        } else if (status === 'off') {
          dayCell.classList.add('day-off');
          dayCell.setAttribute('data-status', 'off');
        }

        // Day number
        const dayNumber = document.createElement('span');
        dayNumber.className = 'day-number';
        dayNumber.textContent = day;
        dayCell.appendChild(dayNumber);

        // Hours / Icon Badge inside day
        if (hours > 0) {
          const hoursBadge = document.createElement('span');
          hoursBadge.className = 'day-hours-badge';
          // Format e.g. "8h" or "4.5h"
          hoursBadge.textContent = `${Number(hours.toFixed(2))}h`;
          dayCell.appendChild(hoursBadge);
        } else if (status === 'leave') {
          const hoursBadge = document.createElement('span');
          hoursBadge.className = 'day-hours-badge';
          hoursBadge.textContent = '🏖️';
          dayCell.appendChild(hoursBadge);
        } else if (status === 'sick') {
          const hoursBadge = document.createElement('span');
          hoursBadge.className = 'day-hours-badge';
          hoursBadge.textContent = '🤒';
          dayCell.appendChild(hoursBadge);
        } else if (status === 'holiday') {
          const hoursBadge = document.createElement('span');
          hoursBadge.className = 'day-hours-badge';
          hoursBadge.textContent = '🎉';
          dayCell.appendChild(hoursBadge);
        } else if (status === 'off') {
          const hoursBadge = document.createElement('span');
          hoursBadge.className = 'day-hours-badge';
          hoursBadge.textContent = '☕';
          dayCell.appendChild(hoursBadge);
        }

        // Tooltip description
        const weekdayStr = dateObj.toLocaleDateString(undefined, { weekday: 'short' });
        const dateFormatted = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        let tooltip = `${weekdayStr}, ${dateFormatted}`;
        if (holiday) {
          tooltip += `\n🎉 Holiday: ${holiday.name}`;
        }
        tooltip += `\nHours: ${hours}h (${status.toUpperCase()})`;
        if (note) tooltip += `\nNote: ${note}`;
        dayCell.title = tooltip;

        // Click to open Day Modal
        dayCell.addEventListener('click', () => openDayModal(dateKey));

        daysGrid.appendChild(dayCell);
      }

      monthHoursBadge.textContent = `${Number(monthTotalHours.toFixed(1))}h (${monthWorkDays}d)`;
      monthCard.appendChild(daysGrid);
      calendarGrid.appendChild(monthCard);
    }

    updateDashboardKPIs();
    renderQuarterlySummary();
    renderMonthlySummaryTable();
    updateHolidaysCountBadge();
  }

  // ==========================================================================
  // Dashboard & Statistics Calculator
  // ==========================================================================
  function updateDashboardKPIs() {
    const stdHours = Number(state.settings.standardDailyHours) || 8;
    const ANNUAL_BASELINE_HOURS = 2080;
    let totalLoggedHours = 0;
    let totalWorkingHours = 0;
    let totalWorkDays = 0;
    let totalOvertimeHours = 0;
    let leaveDays = 0;
    let sickDays = 0;
    let holidayDays = 0;

    // Calculate total weekdays in current year for calendar context
    let totalWeekdaysInYear = 0;
    for (let m = 0; m < 12; m++) {
      const days = getDaysInMonth(state.currentYear, m);
      for (let d = 1; d <= days; d++) {
        const dt = new Date(state.currentYear, m, d);
        if (dt.getDay() !== 0 && dt.getDay() !== 6) {
          totalWeekdaysInYear++;
        }
      }
    }

    // Tally entries for current year
    Object.keys(state.entries).forEach(key => {
      if (key.startsWith(`${state.currentYear}-`)) {
        const entry = state.entries[key];
        const hours = Number(entry.hours) || 0;
        const status = entry.status || 'work';

        if (hours > 0) {
          totalLoggedHours += hours;
          // Only hours with status "work" count as actually working
          if (status === 'work') {
            totalWorkingHours += hours;
            totalWorkDays++;
          }
          if (hours > stdHours) {
            totalOvertimeHours += (hours - stdHours);
          }
        }

        if (status === 'leave') leaveDays++;
        if (status === 'sick') sickDays++;
        if (status === 'holiday') holidayDays++;
      }
    });

    // Also count configured holidays for this year if not explicitly overridden with 'work'
    const holidaysInYear = getHolidaysForYear(state.currentYear);
    holidaysInYear.forEach(h => {
      let holidayKey = h.date;
      if (h.recurring && h.monthDay) {
        holidayKey = `${state.currentYear}-${h.monthDay}`;
      }
      if (holidayKey) {
        const entry = state.entries[holidayKey];
        if (!entry || entry.status === 'holiday') {
          // If not counted yet in holidayDays
          if (!entry) holidayDays++;
        }
      }
    });

    // KPI 1: Total Working Hours
    statTotalHours.innerHTML = `${totalWorkingHours.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })} <span class="stat-unit">hrs</span>`;
    const avgDaily = totalWorkDays > 0 ? (totalWorkingHours / totalWorkDays).toFixed(1) : '0.0';
    statAvgDaily.textContent = `Avg: ${avgDaily}h / work day`;

    // KPI 2: Days Logged
    statTotalDays.innerHTML = `${totalWorkDays} <span class="stat-unit">days</span>`;
    statWorkdaysTarget.textContent = `Out of ~${totalWeekdaysInYear} weekdays in ${state.currentYear}`;

    // KPI 3: Utilization % = total hours actually "working" / 2080
    const utilPct = (totalWorkingHours / ANNUAL_BASELINE_HOURS) * 100;
    statUtilization.textContent = `${utilPct.toFixed(1)}%`;
    utilizationProgressBar.style.width = `${Math.min(utilPct, 100)}%`;
    statTargetProgress.textContent = `Target: 2,080 hrs baseline (${totalWorkingHours.toFixed(1)}h logged)`;

    // KPI 4: Overtime & Leave
    statOvertimeHours.textContent = `${Number(totalOvertimeHours.toFixed(1))}h`;
    statLeaveDays.textContent = `${leaveDays}d`;
    statSickDays.textContent = `${sickDays}d`;
    statHolidays.textContent = `Holidays: ${holidayDays}d`;
  }

  function renderMonthlySummaryTable() {
    monthlySummaryBody.innerHTML = '';
    const stdHours = Number(state.settings.standardDailyHours) || 8;
    const monthlyUtils = [];

    for (let month = 0; month < 12; month++) {
      const daysInMonth = getDaysInMonth(state.currentYear, month);
      let monthWeekdays = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(state.currentYear, month, d);
        if (dt.getDay() !== 0 && dt.getDay() !== 6) {
          monthWeekdays++;
        }
      }

      // Denominator: weekdays of that month * standard daily hours (default 8h)
      const monthTargetHours = monthWeekdays * stdHours;

      let monthWorkingHours = 0;
      let monthWorkDays = 0;
      let monthOT = 0;
      let monthHolidayHours = 0;
      let monthLeaveHours = 0;
      let monthSickHours = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const key = formatDateKey(state.currentYear, month, d);
        const entry = state.entries[key];
        const holiday = getHolidayForDate(key);

        if (entry) {
          const h = Number(entry.hours) || 0;
          const s = entry.status || 'work';

          if (s === 'work') {
            if (h > 0) {
              monthWorkingHours += h;
              monthWorkDays++;
              if (h > stdHours) monthOT += (h - stdHours);
            }
          } else if (s === 'holiday') {
            monthHolidayHours += h > 0 ? h : (holiday && holiday.paidHours !== undefined ? holiday.paidHours : stdHours);
          } else if (s === 'leave') {
            monthLeaveHours += h > 0 ? h : stdHours;
          } else if (s === 'sick') {
            monthSickHours += h > 0 ? h : stdHours;
          }
        } else if (holiday) {
          // Unlogged configured holiday
          monthHolidayHours += (holiday.paidHours !== undefined ? holiday.paidHours : stdHours);
        }
      }

      const util = monthTargetHours > 0 ? (monthWorkingHours / monthTargetHours) * 100 : 0;

      // Store month stats for chart
      monthlyUtils.push({
        monthIndex: month,
        name: MONTH_NAMES[month],
        shortName: MONTH_NAMES[month].substring(0, 3),
        workingHours: monthWorkingHours,
        targetHours: monthTargetHours,
        util: util
      });

      // Format Leave / Sick text in hours
      let leaveSickText = '-';
      if (monthLeaveHours > 0 && monthSickHours > 0) {
        leaveSickText = `${monthLeaveHours.toFixed(1)}h Leave / ${monthSickHours.toFixed(1)}h Sick`;
      } else if (monthLeaveHours > 0) {
        leaveSickText = `${monthLeaveHours.toFixed(1)}h Leave`;
      } else if (monthSickHours > 0) {
        leaveSickText = `${monthSickHours.toFixed(1)}h Sick`;
      }

      const row = document.createElement('tr');
      row.innerHTML = `
        <td><strong>${MONTH_NAMES[month]}</strong></td>
        <td>${monthWorkDays} / ${monthWeekdays}d</td>
        <td><strong>${monthWorkingHours.toFixed(1)}h</strong></td>
        <td>${monthTargetHours}h</td>
        <td><span class="badge ${util >= 100 ? 'badge-ot' : 'badge-leave'}">${util.toFixed(1)}%</span></td>
        <td>${monthHolidayHours > 0 ? `<strong>${monthHolidayHours.toFixed(1)}h</strong>` : '-'}</td>
        <td>${leaveSickText}</td>
        <td>${monthOT > 0 ? `${monthOT.toFixed(1)}h` : '-'}</td>
        <td>
          <div class="table-progress-bar">
            <div class="table-progress-fill" style="width: ${Math.min(util, 100)}%"></div>
          </div>
        </td>
      `;
      monthlySummaryBody.appendChild(row);
    }

    // Render Line Graph
    renderMonthlyUtilizationChart(monthlyUtils);
  }

  // ==========================================================================
  // Monthly Utilization Line Chart Renderer (SVG)
  // ==========================================================================
  function renderMonthlyUtilizationChart(monthlyData) {
    const svg = document.getElementById('utilizationSvgChart');
    if (!svg) return;
    svg.innerHTML = '';

    // Calculate Cumulative Moving Average (Accumulated number of months: Jan = /1, Feb = /2, Mar = /3, etc.)
    const pointsData = monthlyData.map((m, idx) => {
      const windowItems = monthlyData.slice(0, idx + 1); // From January (0) through current month (idx)
      const sumUtil = windowItems.reduce((acc, curr) => acc + curr.util, 0);
      const accumulatedMonths = idx + 1;
      const ma = sumUtil / accumulatedMonths;

      return {
        ...m,
        ma: ma,
        accumulatedMonths: accumulatedMonths
      };
    });

    const svgWidth = 900;
    const svgHeight = 280;
    const padLeft = 55;
    const padRight = 50;
    const padTop = 30;
    const padBottom = 40;

    const plotWidth = svgWidth - padLeft - padRight;
    const plotHeight = svgHeight - padTop - padBottom;

    // Determine max Y scale (at least 120% or max value + buffer)
    const maxVal = Math.max(100, ...pointsData.map(p => Math.max(p.util, p.ma)));
    const maxY = Math.ceil(Math.max(120, maxVal + 15) / 20) * 20; // Multiple of 20

    const getX = (index) => padLeft + (index / (pointsData.length - 1)) * plotWidth;
    const getY = (val) => padTop + plotHeight - (val / maxY) * plotHeight;

    // Create SVG Defs (Gradient for area under monthly line)
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.innerHTML = `
      <linearGradient id="monthlyGradient" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.45" />
        <stop offset="100%" stop-color="var(--primary)" stop-opacity="0.0" />
      </linearGradient>
    `;
    svg.appendChild(defs);

    // 1. Draw Grid Lines and Y-Axis Labels
    const ySteps = 5;
    for (let i = 0; i <= ySteps; i++) {
      const yVal = (maxY / ySteps) * i;
      const yPos = getY(yVal);

      // Grid line
      const gridLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      gridLine.setAttribute('x1', padLeft);
      gridLine.setAttribute('y1', yPos);
      gridLine.setAttribute('x2', padLeft + plotWidth);
      gridLine.setAttribute('y2', yPos);
      gridLine.setAttribute('class', 'chart-grid-line');
      svg.appendChild(gridLine);

      // Y-axis Label
      const yText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      yText.setAttribute('x', padLeft - 10);
      yText.setAttribute('y', yPos + 4);
      yText.setAttribute('text-anchor', 'end');
      yText.setAttribute('class', 'chart-axis-text');
      yText.textContent = `${Math.round(yVal)}%`;
      svg.appendChild(yText);
    }

    // 2. Draw 95.25% Red Target Reference Line
    const target9525Y = getY(95.25);
    const line9525 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line9525.setAttribute('x1', padLeft);
    line9525.setAttribute('y1', target9525Y);
    line9525.setAttribute('x2', padLeft + plotWidth);
    line9525.setAttribute('y2', target9525Y);
    line9525.setAttribute('class', 'chart-ref-line-red');
    svg.appendChild(line9525);

    // 95.25% Target label on right
    const text9525 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text9525.setAttribute('x', padLeft + plotWidth + 6);
    text9525.setAttribute('y', target9525Y + 4);
    text9525.setAttribute('class', 'chart-axis-text');
    text9525.setAttribute('style', 'fill: #f43f5e; font-weight: 700;');
    text9525.textContent = '95.25%';
    svg.appendChild(text9525);

    // 3. Draw X-Axis Month Labels
    pointsData.forEach((p, idx) => {
      const xPos = getX(idx);
      const xText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      xText.setAttribute('x', xPos);
      xText.setAttribute('y', svgHeight - 12);
      xText.setAttribute('text-anchor', 'middle');
      xText.setAttribute('class', 'chart-axis-text');
      xText.textContent = p.shortName;
      svg.appendChild(xText);
    });

    // 4. Construct Paths
    let monthlyPathD = '';
    let monthlyAreaD = `M ${getX(0)} ${getY(0)}`;
    let maPathD = '';

    pointsData.forEach((p, idx) => {
      const x = getX(idx);
      const yMonthly = getY(p.util);
      const yMA = getY(p.ma);

      if (idx === 0) {
        monthlyPathD += `M ${x} ${yMonthly}`;
        monthlyAreaD = `M ${x} ${getY(0)} L ${x} ${yMonthly}`;
        maPathD += `M ${x} ${yMA}`;
      } else {
        monthlyPathD += ` L ${x} ${yMonthly}`;
        monthlyAreaD += ` L ${x} ${yMonthly}`;
        maPathD += ` L ${x} ${yMA}`;
      }
    });

    monthlyAreaD += ` L ${getX(pointsData.length - 1)} ${getY(0)} Z`;

    // Monthly Area Fill
    const areaPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    areaPath.setAttribute('d', monthlyAreaD);
    areaPath.setAttribute('class', 'chart-area-monthly');
    svg.appendChild(areaPath);

    // Line 1: Monthly Utilization Path
    const monthlyPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    monthlyPath.setAttribute('d', monthlyPathD);
    monthlyPath.setAttribute('class', 'chart-line-monthly');
    svg.appendChild(monthlyPath);

    // Line 2: Cumulative Moving Average Path
    const maPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    maPath.setAttribute('d', maPathD);
    maPath.setAttribute('class', 'chart-line-ma');
    svg.appendChild(maPath);

    // 5. Draw Interactive Data Points & Tooltips
    pointsData.forEach((p, idx) => {
      const x = getX(idx);
      const yMonthly = getY(p.util);
      const yMA = getY(p.ma);

      // Monthly Point Circle
      const pointMonthly = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      pointMonthly.setAttribute('cx', x);
      pointMonthly.setAttribute('cy', yMonthly);
      pointMonthly.setAttribute('r', '4.5');
      pointMonthly.setAttribute('class', 'chart-point-monthly');

      const tooltipMonthly = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      tooltipMonthly.textContent = `${p.name} ${state.currentYear}\nMonthly Utilization: ${p.util.toFixed(1)}%\nWorking Hours: ${p.workingHours.toFixed(1)}h / ${p.targetHours}h`;
      pointMonthly.appendChild(tooltipMonthly);
      svg.appendChild(pointMonthly);

      // Moving Average Point Circle
      const pointMA = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      pointMA.setAttribute('cx', x);
      pointMA.setAttribute('cy', yMA);
      pointMA.setAttribute('r', '4');
      pointMA.setAttribute('class', 'chart-point-ma');

      const tooltipMA = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      tooltipMA.textContent = `${p.name} (Cumulative Avg over ${p.accumulatedMonths} month${p.accumulatedMonths > 1 ? 's' : ''}): ${p.ma.toFixed(1)}%`;
      pointMA.appendChild(tooltipMA);
      svg.appendChild(pointMA);
    });
  }

  // ==========================================================================
  // Quarterly Utilization Section
  // ==========================================================================
  function renderQuarterlySummary() {
    const quarterlyGrid = document.getElementById('quarterlyGrid');
    if (!quarterlyGrid) return;
    quarterlyGrid.innerHTML = '';

    const stdHours = Number(state.settings.standardDailyHours) || 8;
    const quarters = [
      { name: 'Q1', label: 'Jan - Mar', months: [0, 1, 2] },
      { name: 'Q2', label: 'Apr - Jun', months: [3, 4, 5] },
      { name: 'Q3', label: 'Jul - Sep', months: [6, 7, 8] },
      { name: 'Q4', label: 'Oct - Dec', months: [9, 10, 11] }
    ];

    quarters.forEach(q => {
      let quarterWeekdays = 0;
      let quarterWorkingHours = 0;
      let quarterWorkDays = 0;
      let quarterOT = 0;
      let quarterHolidayHours = 0;
      let quarterLeaveHours = 0;
      let quarterSickHours = 0;

      q.months.forEach(month => {
        const daysInMonth = getDaysInMonth(state.currentYear, month);

        for (let d = 1; d <= daysInMonth; d++) {
          const dt = new Date(state.currentYear, month, d);
          if (dt.getDay() !== 0 && dt.getDay() !== 6) {
            quarterWeekdays++;
          }

          const key = formatDateKey(state.currentYear, month, d);
          const entry = state.entries[key];
          const holiday = getHolidayForDate(key);

          if (entry) {
            const h = Number(entry.hours) || 0;
            const s = entry.status || 'work';

            if (s === 'work') {
              if (h > 0) {
                quarterWorkingHours += h;
                quarterWorkDays++;
                if (h > stdHours) quarterOT += (h - stdHours);
              }
            } else if (s === 'holiday') {
              quarterHolidayHours += h > 0 ? h : (holiday && holiday.paidHours !== undefined ? holiday.paidHours : stdHours);
            } else if (s === 'leave') {
              quarterLeaveHours += h > 0 ? h : stdHours;
            } else if (s === 'sick') {
              quarterSickHours += h > 0 ? h : stdHours;
            }
          } else if (holiday) {
            quarterHolidayHours += (holiday.paidHours !== undefined ? holiday.paidHours : stdHours);
          }
        }
      });

      // Formula: actual working hours / (quarter weekdays * 8)
      const quarterTargetHours = quarterWeekdays * stdHours;
      const quarterUtil = quarterTargetHours > 0 ? (quarterWorkingHours / quarterTargetHours) * 100 : 0;

      const card = document.createElement('div');
      card.className = 'quarter-card';
      card.innerHTML = `
        <div>
          <div class="quarter-card-header">
            <div>
              <span class="quarter-name">${q.name}</span>
              <span class="quarter-months">(${q.label})</span>
            </div>
            <span class="badge ${quarterUtil >= 100 ? 'badge-ot' : 'badge-leave'}">${quarterUtil.toFixed(1)}%</span>
          </div>
          <div class="quarter-util-value">${quarterUtil.toFixed(1)}%</div>
          <div class="progress-bar-container">
            <div class="progress-bar-fill" style="width: ${Math.min(quarterUtil, 100)}%"></div>
          </div>
        </div>

        <div class="quarter-stats-list">
          <div class="quarter-stat-row">
            <span>Working / Target:</span>
            <strong>${quarterWorkingHours.toFixed(1)}h / ${quarterTargetHours}h</strong>
          </div>
          <div class="quarter-stat-row">
            <span>Work Days:</span>
            <strong>${quarterWorkDays} / ${quarterWeekdays} weekdays</strong>
          </div>
          <div class="quarter-stat-row">
            <span>Holidays (hrs):</span>
            <strong>${quarterHolidayHours > 0 ? `${quarterHolidayHours.toFixed(1)}h` : '-'}</strong>
          </div>
          <div class="quarter-stat-row">
            <span>Leave / Sick:</span>
            <strong>${(quarterLeaveHours + quarterSickHours) > 0 ? `${(quarterLeaveHours + quarterSickHours).toFixed(1)}h` : '-'}</strong>
          </div>
          <div class="quarter-stat-row">
            <span>Overtime:</span>
            <strong>${quarterOT > 0 ? `${quarterOT.toFixed(1)}h` : '-'}</strong>
          </div>
        </div>
      `;

      quarterlyGrid.appendChild(card);
    });
  }

  // ==========================================================================
  // Day Detail Modal
  // ==========================================================================
  function openDayModal(dateKey) {
    state.activeModalDate = dateKey;
    const dateObj = parseDateKey(dateKey);

    const fullDateFormatted = dateObj.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });

    modalDateTitle.textContent = fullDateFormatted;

    const isWeekend = isWeekendDay(dateObj, state.settings.weekStart);
    modalDaySubtitle.textContent = isWeekend ? 'Weekend Day' : 'Standard Weekday';

    const entry = state.entries[dateKey] || { hours: '', status: 'work', note: '' };
    const holiday = getHolidayForDate(dateKey);

    // Holiday alert banner
    if (holiday) {
      modalHolidayBanner.style.display = 'flex';
      modalHolidayName.textContent = holiday.name;
      modalApplyHolidayHoursBtn.textContent = `Set Paid ${holiday.paidHours !== undefined ? holiday.paidHours : 8}h`;
      modalApplyHolidayHoursBtn.onclick = () => {
        const ph = holiday.paidHours !== undefined ? holiday.paidHours : 8;
        modalHoursInput.value = ph;
        const holRadio = document.querySelector('input[name="workStatus"][value="holiday"]');
        if (holRadio) holRadio.checked = true;
        updatePresetHighlight(ph);
      };
    } else {
      modalHolidayBanner.style.display = 'none';
    }

    modalHoursInput.value = (entry.hours !== undefined && entry.hours !== '') ? entry.hours : '';
    modalNoteInput.value = entry.note || '';

    // Set Radio Status
    let statusVal = entry.status || (holiday ? 'holiday' : 'work');
    if (entry.status) statusVal = entry.status;
    const radio = document.querySelector(`input[name="workStatus"][value="${statusVal}"]`);
    if (radio) radio.checked = true;

    // Update active preset button highlight
    updatePresetHighlight(entry.hours);

    dayModal.style.display = 'flex';
    modalHoursInput.focus();
    modalHoursInput.select();
  }

  function closeDayModal() {
    dayModal.style.display = 'none';
    state.activeModalDate = null;
  }

  function updatePresetHighlight(hours) {
    document.querySelectorAll('.preset-btn').forEach(btn => {
      const btnHours = Number(btn.dataset.hours);
      if (hours !== '' && Number(hours) === btnHours) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  function saveActiveDay() {
    if (!state.activeModalDate) return;

    const hoursVal = modalHoursInput.value.trim();
    const hoursNum = hoursVal === '' ? 0 : Number(hoursVal);
    const selectedStatus = document.querySelector('input[name="workStatus"]:checked')?.value || 'work';
    const noteVal = modalNoteInput.value.trim();

    if (isNaN(hoursNum) || hoursNum < 0 || hoursNum > 24) {
      showToast('⚠️ Please enter valid hours between 0 and 24');
      modalHoursInput.focus();
      return;
    }

    if (hoursNum === 0 && selectedStatus === 'work' && !noteVal) {
      // Empty entry -> delete key
      delete state.entries[state.activeModalDate];
    } else {
      state.entries[state.activeModalDate] = {
        hours: hoursNum,
        status: selectedStatus,
        note: noteVal
      };
    }

    saveToStorage();
    renderCalendar();
    closeDayModal();
    showToast(`Saved ${state.activeModalDate}: ${hoursNum}h`);
  }

  function clearActiveDay() {
    if (!state.activeModalDate) return;
    delete state.entries[state.activeModalDate];
    saveToStorage();
    renderCalendar();
    closeDayModal();
    showToast(`Cleared entry for ${state.activeModalDate}`);
  }

  // Quick preset button click handler
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const h = Number(btn.dataset.hours);
      modalHoursInput.value = h;
      updatePresetHighlight(h);

      // If preset is 0h, set status to 'off', else if was 'off' set to 'work'
      if (h === 0) {
        const offRadio = document.querySelector('input[name="workStatus"][value="off"]');
        if (offRadio) offRadio.checked = true;
      } else {
        const currentStatus = document.querySelector('input[name="workStatus"]:checked')?.value;
        if (currentStatus === 'off') {
          const workRadio = document.querySelector('input[name="workStatus"][value="work"]');
          if (workRadio) workRadio.checked = true;
        }
      }
    });
  });

  modalHoursInput.addEventListener('input', () => {
    updatePresetHighlight(modalHoursInput.value);
  });

  // Modal Navigation
  modalPrevDayBtn.addEventListener('click', () => {
    if (!state.activeModalDate) return;
    const prevKey = addDaysToKey(state.activeModalDate, -1);
    openDayModal(prevKey);
  });

  modalNextDayBtn.addEventListener('click', () => {
    if (!state.activeModalDate) return;
    const nextKey = addDaysToKey(state.activeModalDate, 1);
    openDayModal(nextKey);
  });

  closeModalBtn.addEventListener('click', closeDayModal);
  modalSaveBtn.addEventListener('click', saveActiveDay);
  modalClearBtn.addEventListener('click', clearActiveDay);

  // Close on backdrop click
  dayModal.addEventListener('click', (e) => {
    if (e.target === dayModal) closeDayModal();
  });

  // ==========================================================================
  // Bulk / Batch Fill
  // ==========================================================================
  function openBatchModal() {
    batchHoursInput.value = state.settings.standardDailyHours || 8;
    batchNoteInput.value = '';
    batchMonthSelect.value = new Date().getMonth();

    const todayStr = getTodayKey();
    batchStartDate.value = `${state.currentYear}-01-01`;
    batchEndDate.value = `${state.currentYear}-12-31`;

    batchModal.style.display = 'flex';
  }

  function closeBatchModal() {
    batchModal.style.display = 'none';
  }

  batchFillBtn.addEventListener('click', openBatchModal);
  closeBatchModalBtn.addEventListener('click', closeBatchModal);
  cancelBatchBtn.addEventListener('click', closeBatchModal);

  batchScopeMonth.addEventListener('click', () => {
    batchScopeMode = 'month';
    batchScopeMonth.classList.add('active');
    batchScopeYear.classList.remove('active');
    batchScopeCustom.classList.remove('active');
    batchMonthSelectGroup.style.display = 'block';
    batchCustomRangeGroup.style.display = 'none';
  });

  batchScopeYear.addEventListener('click', () => {
    batchScopeMode = 'year';
    batchScopeMonth.classList.remove('active');
    batchScopeYear.classList.add('active');
    batchScopeCustom.classList.remove('active');
    batchMonthSelectGroup.style.display = 'none';
    batchCustomRangeGroup.style.display = 'none';
  });

  batchScopeCustom.addEventListener('click', () => {
    batchScopeMode = 'custom';
    batchScopeMonth.classList.remove('active');
    batchScopeYear.classList.remove('active');
    batchScopeCustom.classList.add('active');
    batchMonthSelectGroup.style.display = 'none';
    batchCustomRangeGroup.style.display = 'flex';
  });

  applyBatchBtn.addEventListener('click', () => {
    const hours = Number(batchHoursInput.value) || 0;
    const status = batchStatusSelect.value;
    const note = batchNoteInput.value.trim();
    const overwrite = batchOverwrite.checked;

    // Selected weekdays
    const weekdaysToFill = {
      1: document.getElementById('fillMon').checked,
      2: document.getElementById('fillTue').checked,
      3: document.getElementById('fillWed').checked,
      4: document.getElementById('fillThu').checked,
      5: document.getElementById('fillFri').checked,
      6: document.getElementById('fillSat').checked,
      0: document.getElementById('fillSun').checked
    };

    let startDate, endDate;

    if (batchScopeMode === 'month') {
      const month = Number(batchMonthSelect.value);
      startDate = new Date(state.currentYear, month, 1);
      endDate = new Date(state.currentYear, month, getDaysInMonth(state.currentYear, month));
    } else if (batchScopeMode === 'year') {
      startDate = new Date(state.currentYear, 0, 1);
      endDate = new Date(state.currentYear, 11, 31);
    } else {
      if (!batchStartDate.value || !batchEndDate.value) {
        showToast('⚠️ Please provide start and end dates');
        return;
      }
      startDate = new Date(batchStartDate.value);
      endDate = new Date(batchEndDate.value);
    }

    if (startDate > endDate) {
      showToast('⚠️ Start date cannot be after end date');
      return;
    }

    let countFilled = 0;
    const cur = new Date(startDate);

    while (cur <= endDate) {
      const dayOfWeek = cur.getDay(); // 0-6
      if (weekdaysToFill[dayOfWeek]) {
        const key = formatDateKey(cur.getFullYear(), cur.getMonth(), cur.getDate());
        if (overwrite || !state.entries[key]) {
          state.entries[key] = {
            hours: hours,
            status: status,
            note: note
          };
          countFilled++;
        }
      }
      cur.setDate(cur.getDate() + 1);
    }

    saveToStorage();
    renderCalendar();
    closeBatchModal();
    showToast(`Bulk fill applied to ${countFilled} days!`);
  });

  // ==========================================================================
  // Holiday Management
  // ==========================================================================
  function updateHolidaysCountBadge() {
    const list = getHolidaysForYear(state.currentYear);
    if (holidaysCountBadge) {
      holidaysCountBadge.textContent = list.length;
    }
  }

  function renderHolidaysList() {
    holidaysListContainer.innerHTML = '';
    holidaysYearSpan.textContent = state.currentYear;

    const list = getHolidaysForYear(state.currentYear);
    holidaysListCount.textContent = list.length;

    if (list.length === 0) {
      holidaysListContainer.innerHTML = `
        <div class="holiday-empty-state">
          No holidays configured yet for ${state.currentYear}.<br/>
          Add custom dates above or click <strong>+ Load Common Holidays</strong>.
        </div>
      `;
      return;
    }

    // Sort chronologically
    list.sort((a, b) => {
      const dateA = a.date || `${state.currentYear}-${a.monthDay}`;
      const dateB = b.date || `${state.currentYear}-${b.monthDay}`;
      return dateA.localeCompare(dateB);
    });

    list.forEach(h => {
      const dateStr = h.date || `${state.currentYear}-${h.monthDay}`;
      const dt = parseDateKey(dateStr);
      const formattedDate = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', weekday: 'short' });

      const row = document.createElement('div');
      row.className = 'holiday-item-row';
      row.innerHTML = `
        <div class="holiday-item-info">
          <span class="holiday-item-date">${formattedDate}</span>
          <span class="holiday-item-name">${h.name}</span>
        </div>
        <div class="holiday-item-tags">
          ${h.recurring ? '<span class="tag-recurring">Annual</span>' : ''}
          <span class="tag-paid">${h.paidHours !== undefined ? h.paidHours : 8}h</span>
          <button type="button" class="btn-delete-holiday" title="Delete Holiday" data-id="${h.id}">&times;</button>
        </div>
      `;

      row.querySelector('.btn-delete-holiday').addEventListener('click', () => {
        deleteHoliday(h.id);
      });

      holidaysListContainer.appendChild(row);
    });
  }

  function openHolidaysModal() {
    holidayDateInput.value = `${state.currentYear}-01-01`;
    holidayNameInput.value = '';
    holidayPaidHoursSelect.value = '8';
    holidayRecurringInput.checked = true;

    renderHolidaysList();
    holidaysModal.style.display = 'flex';
  }

  function closeHolidaysModal() {
    holidaysModal.style.display = 'none';
  }

  function addHoliday() {
    const dateVal = holidayDateInput.value;
    const nameVal = holidayNameInput.value.trim();
    const paidHoursVal = Number(holidayPaidHoursSelect.value) || 0;
    const isRecurring = holidayRecurringInput.checked;

    if (!dateVal) {
      showToast('⚠️ Please select a holiday date.');
      holidayDateInput.focus();
      return;
    }

    if (!nameVal) {
      showToast('⚠️ Please enter a holiday name.');
      holidayNameInput.focus();
      return;
    }

    const [, mm, dd] = dateVal.split('-');
    const newHoliday = {
      id: 'h_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      name: nameVal,
      paidHours: paidHoursVal,
      recurring: isRecurring,
      monthDay: `${mm}-${dd}`,
      date: isRecurring ? undefined : dateVal
    };

    state.holidays.push(newHoliday);
    saveHolidaysToStorage();
    renderHolidaysList();
    renderCalendar();
    showToast(`Added holiday: ${nameVal}`);

    holidayNameInput.value = '';
  }

  function deleteHoliday(id) {
    state.holidays = state.holidays.filter(h => h.id !== id);
    saveHolidaysToStorage();
    renderHolidaysList();
    renderCalendar();
    showToast('Holiday deleted.');
  }

  function loadDefaultCommonHolidays() {
    if (confirm('Load standard common public holidays into your calendar?')) {
      const existingIds = new Set(state.holidays.map(h => h.name.toLowerCase()));
      let added = 0;

      DEFAULT_COMMON_HOLIDAYS.forEach(dh => {
        if (!existingIds.has(dh.name.toLowerCase())) {
          state.holidays.push({ ...dh });
          added++;
        }
      });

      saveHolidaysToStorage();
      renderHolidaysList();
      renderCalendar();
      showToast(`Loaded ${added} standard holidays!`);
    }
  }

  function clearAllHolidays() {
    if (confirm('Are you sure you want to clear ALL configured holidays?')) {
      state.holidays = [];
      saveHolidaysToStorage();
      renderHolidaysList();
      renderCalendar();
      showToast('All holidays cleared.');
    }
  }

  // Universal Secure File Downloader for GitHub Pages / HTTPS
  function downloadFile(content, fileName, mimeType) {
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (link.parentNode) link.parentNode.removeChild(link);
        URL.revokeObjectURL(url);
      }, 200);
    } catch (err) {
      console.warn('Blob download error, falling back to data URL:', err);
      const encoded = encodeURIComponent(content);
      const link = document.createElement('a');
      link.href = `data:${mimeType};charset=utf-8,${encoded}`;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (link.parentNode) link.parentNode.removeChild(link);
      }, 200);
    }
  }

  function exportHolidaysToJson() {
    const list = state.holidays || [];
    if (list.length === 0) {
      showToast('No holidays configured to export.');
      return;
    }

    const exportPayload = {
      type: 'pum_holidays',
      version: '1.0',
      year: state.currentYear,
      exportedAt: new Date().toISOString(),
      holidays: list
    };

    const jsonStr = JSON.stringify(exportPayload, null, 2);
    downloadFile(jsonStr, `holidays_calendar_${state.currentYear}.json`, 'application/json;charset=utf-8;');
    showToast(`Exported ${list.length} holidays to JSON!`);
  }

  function processHolidaysImport(incomingHolidays, isFullBackup = false) {
    if (!Array.isArray(incomingHolidays) || incomingHolidays.length === 0) {
      showToast('⚠️ No valid holiday entries found in file.');
      return false;
    }

    // Sanitize and validate incoming holidays
    const validHolidays = incomingHolidays.filter(h => h && h.name && (h.date || h.monthDay)).map(h => ({
      id: h.id || 'h_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      name: String(h.name).trim(),
      paidHours: (h.paidHours !== undefined && !isNaN(Number(h.paidHours))) ? Number(h.paidHours) : 8,
      recurring: Boolean(h.recurring),
      monthDay: h.monthDay ? String(h.monthDay) : (h.date ? String(h.date).substring(5) : undefined),
      date: h.recurring ? undefined : h.date
    }));

    if (validHolidays.length === 0) {
      showToast('⚠️ JSON file did not contain recognized holiday dates.');
      return false;
    }

    if (isFullBackup) {
      state.holidays = validHolidays;
    } else {
      let mode = true;
      try {
        mode = confirm(`Found ${validHolidays.length} holidays in JSON file.\n\nClick "OK" to MERGE with your existing holidays.\nClick "Cancel" to REPLACE all existing holidays.`);
      } catch (e) {
        mode = true;
      }

      if (mode) {
        // Merge without duplicates by name and date/monthDay
        const existingKeys = new Set(state.holidays.map(h => `${(h.name || '').toLowerCase()}_${h.monthDay || h.date}`));
        let addedCount = 0;
        validHolidays.forEach(vh => {
          const key = `${vh.name.toLowerCase()}_${vh.monthDay || vh.date}`;
          if (!existingKeys.has(key)) {
            state.holidays.push(vh);
            addedCount++;
          }
        });
        showToast(`Merged ${addedCount} new holidays!`);
      } else {
        state.holidays = validHolidays;
        showToast(`Replaced with ${validHolidays.length} imported holidays!`);
      }
    }

    saveHolidaysToStorage();
    renderHolidaysList();
    renderCalendar();
    return true;
  }

  if (exportHolidaysJsonBtn) {
    exportHolidaysJsonBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      exportHolidaysToJson();
    });
  }

  if (importHolidaysJsonBtn && importHolidaysFileInput) {
    importHolidaysJsonBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      importHolidaysFileInput.value = '';
      importHolidaysFileInput.click();
    });

    importHolidaysFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const rawText = String(event.target.result || '').replace(/^\uFEFF/, '').trim();
          const json = JSON.parse(rawText);
          let holidaysToImport = null;

          if (Array.isArray(json)) {
            holidaysToImport = json;
          } else if (json && Array.isArray(json.holidays)) {
            holidaysToImport = json.holidays;
          } else if (json && typeof json === 'object') {
            if (json.name && (json.date || json.monthDay)) {
              holidaysToImport = [json];
            }
          }

          if (holidaysToImport) {
            processHolidaysImport(holidaysToImport, false);
          } else {
            showToast('⚠️ Invalid holiday JSON format.');
          }
        } catch (err) {
          console.error('Holiday import parse error:', err);
          showToast('⚠️ Could not parse JSON file.');
        }
        importHolidaysFileInput.value = '';
      };
      reader.readAsText(file);
    });
  }

  holidaysBtn.addEventListener('click', openHolidaysModal);
  closeHolidaysModalBtn.addEventListener('click', closeHolidaysModal);
  doneHolidaysBtn.addEventListener('click', closeHolidaysModal);
  addHolidayBtn.addEventListener('click', addHoliday);
  loadUsHolidaysBtn.addEventListener('click', loadDefaultCommonHolidays);
  clearAllHolidaysBtn.addEventListener('click', clearAllHolidays);

  // ==========================================================================
  // Settings & Customization
  // ==========================================================================
  function openSettingsModal() {
    settingStandardDailyHours.value = state.settings.standardDailyHours || 8;
    settingWeekStart.value = state.settings.weekStart !== undefined ? state.settings.weekStart : 1;
    settingHourlyRate.value = state.settings.hourlyRate || '';
    settingsModal.style.display = 'flex';
  }

  function closeSettingsModal() {
    settingsModal.style.display = 'none';
  }

  settingsBtn.addEventListener('click', openSettingsModal);
  closeSettingsModalBtn.addEventListener('click', closeSettingsModal);

  saveSettingsBtn.addEventListener('click', () => {
    state.settings.standardDailyHours = Number(settingStandardDailyHours.value) || 8;
    state.settings.weekStart = Number(settingWeekStart.value);
    state.settings.hourlyRate = Number(settingHourlyRate.value) || 0;

    saveToStorage();
    renderCalendar();
    closeSettingsModal();
    showToast('Settings saved successfully!');
  });

  clearCurrentYearBtn.addEventListener('click', () => {
    if (confirm(`Are you sure you want to clear all logged entries for ${state.currentYear}?`)) {
      Object.keys(state.entries).forEach(key => {
        if (key.startsWith(`${state.currentYear}-`)) {
          delete state.entries[key];
        }
      });
      saveToStorage();
      renderCalendar();
      closeSettingsModal();
      showToast(`Cleared all entries for ${state.currentYear}`);
    }
  });

  resetAllDataBtn.addEventListener('click', () => {
    if (confirm('⚠️ DANGER: Are you sure you want to reset ALL timesheet entries and settings across all years?')) {
      state.entries = {};
      state.settings = { ...defaultSettings };
      saveToStorage();
      renderCalendar();
      closeSettingsModal();
      showToast('All data has been reset.');
    }
  });

  // ==========================================================================
  // Theme Toggle
  // ==========================================================================
  function applyTheme(theme) {
    state.settings.theme = theme;
    document.body.setAttribute('data-theme', theme);
    if (theme === 'light') {
      themeIconSun.style.display = 'none';
      themeIconMoon.style.display = 'block';
    } else {
      themeIconSun.style.display = 'block';
      themeIconMoon.style.display = 'none';
    }
    saveToStorage();
  }

  themeToggleBtn.addEventListener('click', () => {
    const currentTheme = document.body.getAttribute('data-theme') || 'dark';
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme);
  });

  // ==========================================================================
  // Export & Import
  // ==========================================================================
  exportDropdownBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    exportMenu.classList.toggle('show');
  });

  document.addEventListener('click', () => {
    exportMenu.classList.remove('show');
  });

  exportCsvBtn.addEventListener('click', () => {
    exportToCsv();
  });

  exportJsonBtn.addEventListener('click', () => {
    exportToJson();
  });

  function exportToCsv() {
    const keys = Object.keys(state.entries).sort();
    if (keys.length === 0 && state.holidays.length === 0) {
      showToast('No entries to export.');
      return;
    }

    const stdHours = Number(state.settings.standardDailyHours) || 8;
    const rows = [
      ['Date', 'Year', 'Month', 'Day', 'DayOfWeek', 'Hours', 'Status', 'OvertimeHours', 'HolidayName', 'Note']
    ];

    keys.forEach(k => {
      const entry = state.entries[k];
      const dt = parseDateKey(k);
      const hours = Number(entry.hours) || 0;
      const ot = hours > stdHours ? (hours - stdHours) : 0;
      const dayOfWeek = dt.toLocaleDateString('en-US', { weekday: 'short' });
      const holiday = getHolidayForDate(k);

      rows.push([
        k,
        dt.getFullYear(),
        dt.getMonth() + 1,
        dt.getDate(),
        dayOfWeek,
        hours,
        entry.status || 'work',
        ot,
        `"${(holiday ? holiday.name : '').replace(/"/g, '""')}"`,
        `"${(entry.note || '').replace(/"/g, '""')}"`
      ]);
    });

    const csvContent = rows.map(r => r.join(',')).join('\n');
    downloadFile(csvContent, `work_hours_calendar_${state.currentYear}.csv`, 'text/csv;charset=utf-8;');
    showToast('CSV export downloaded!');
  }

  function exportToJson() {
    const exportObject = {
      version: '1.1',
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      holidays: state.holidays,
      entries: state.entries
    };

    const jsonStr = JSON.stringify(exportObject, null, 2);
    downloadFile(jsonStr, `pum_calendar_backup_${state.currentYear}.json`, 'application/json;charset=utf-8;');
    showToast('JSON backup downloaded!');
  }

  importBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    importFileInput.value = '';
    importFileInput.click();
  });

  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const rawText = String(event.target.result || '').replace(/^\uFEFF/, '').trim();
        const json = JSON.parse(rawText);

        // Handle standalone holidays file or full backup
        if (Array.isArray(json) || (json.type === 'pum_holidays' && Array.isArray(json.holidays))) {
          const hList = Array.isArray(json) ? json : json.holidays;
          processHolidaysImport(hList, false);
        } else if (json.entries && typeof json.entries === 'object') {
          let shouldMerge = true;
          try {
            shouldMerge = confirm('Import data? This will merge with your existing calendar entries and holidays.');
          } catch (e) {
            shouldMerge = true;
          }

          if (shouldMerge) {
            state.entries = { ...state.entries, ...json.entries };
            if (json.settings) {
              state.settings = { ...state.settings, ...json.settings };
            }
            if (Array.isArray(json.holidays)) {
              processHolidaysImport(json.holidays, true);
            }
            saveToStorage();
            renderCalendar();
            showToast('Data and holidays imported successfully!');
          }
        } else {
          showToast('⚠️ Invalid JSON backup format.');
        }
      } catch (err) {
        console.error('Import parse error:', err);
        showToast('⚠️ Failed to parse JSON file.');
      }
      importFileInput.value = '';
    };
    reader.readAsText(file);
  });

  printBtn.addEventListener('click', () => {
    window.print();
  });

  // ==========================================================================
  // Toast Helper
  // ==========================================================================
  let toastTimer = null;
  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.style.display = 'block';

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.style.display = 'none';
    }, 2800);
  }

  // ==========================================================================
  // Year Navigation & Monthly Summary Toggle
  // ==========================================================================
  prevYearBtn.addEventListener('click', () => {
    state.currentYear--;
    renderCalendar();
  });

  nextYearBtn.addEventListener('click', () => {
    state.currentYear++;
    renderCalendar();
  });

  currentYearBtn.addEventListener('click', () => {
    state.currentYear = new Date().getFullYear();
    renderCalendar();
  });

  toggleMonthlySummary.addEventListener('click', () => {
    const isHidden = monthlySummaryContainer.style.display === 'none';
    monthlySummaryContainer.style.display = isHidden ? 'block' : 'none';
    toggleSummaryBtn.textContent = isHidden ? 'Hide Details' : 'View Details';
  });

  // ==========================================================================
  // Keyboard Shortcuts
  // ==========================================================================
  document.addEventListener('keydown', (e) => {
    // If Day Modal is open
    if (dayModal.style.display === 'flex') {
      if (e.key === 'Escape') {
        closeDayModal();
      } else if (e.key === 'Enter' && e.target !== modalNoteInput) {
        e.preventDefault();
        saveActiveDay();
      } else if (e.key === 'ArrowLeft' && e.target !== modalHoursInput && e.target !== modalNoteInput) {
        e.preventDefault();
        modalPrevDayBtn.click();
      } else if (e.key === 'ArrowRight' && e.target !== modalHoursInput && e.target !== modalNoteInput) {
        e.preventDefault();
        modalNextDayBtn.click();
      }
    } else if (holidaysModal.style.display === 'flex') {
      if (e.key === 'Escape') closeHolidaysModal();
    } else if (batchModal.style.display === 'flex') {
      if (e.key === 'Escape') closeBatchModal();
    } else if (settingsModal.style.display === 'flex') {
      if (e.key === 'Escape') closeSettingsModal();
    } else {
      // Global navigation
      if (e.key === 'ArrowLeft') {
        prevYearBtn.click();
      } else if (e.key === 'ArrowRight') {
        nextYearBtn.click();
      }
    }
  });

  // ==========================================================================
  // Initial Boot
  // ==========================================================================
  function init() {
    loadFromStorage();
    applyTheme(state.settings.theme || 'dark');
    renderCalendar();
  }

  init();
})();
