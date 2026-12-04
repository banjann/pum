# PUM - Project Utilization Monitoring & Annual Work Hours Calendar

A fast, modern, and serverless annual calendar web application for tracking and monitoring daily work hours, project utilization, overtime, and leave.

## 🚀 Key Features

- **Annual 12-Month Calendar View**: View all 12 months at a glance with responsive grid layouts.
- **Visual Work Heatmap**: Color-coded day cells indicating work intensity (0h, 1-4h half day, 5-7.5h, 8h standard, >8h overtime).
- **Day Detail Editor**: Single click on any day to log exact hours (0.25h precision), quick presets (`0h`, `2h`, `4h`, `6h`, `8h`, `10h`), work category (Working, Vacation, Sick, Public Holiday, Day Off), and project/task notes.
- **Holiday Management & Custom Dates**:
  - Configure public and company holidays for any year with custom names and dates.
  - Option to set recurring annual holidays (e.g., Dec 25, Jan 1, Jul 4) or fixed dates.
  - Set paid holiday hours (e.g., 8h paid holiday or 0h day off).
  - Quick **+ Load Common Holidays** preset button to populate standard public holidays.
  - Automatic celebration indicator (`🎉`) on calendar day cells and tooltips.
  - Day modal alerts with 1-click **Set Paid 8h** button when clicking on a holiday.
- **Bulk Fill Tool**: Quickly populate days for an entire month, year, or custom date range (e.g. fill Mon-Fri with 8h).
- **KPI Metrics & Analytics**:
  - Total Logged Hours & Daily Average
  - Working Days Count vs Total Annual Weekdays
  - Annual Target Utilization % (with visual progress bar)
  - Overtime Hours, Vacation/Leave Days, Sick Days, Public Holidays
  - Monthly Breakdown summary table with target vs logged hours and progress bars
  - Dynamic **Monthly Utilization Trend Line Graph** comparing Monthly Utilization % vs. Cumulative Moving Average (accumulated months: January = over 1, February = over 2, March = over 3, etc.) with 95.25% target reference line
  - Dedicated **Quarterly Utilization Breakdown** cards (Q1-Q4) computed as $\frac{\text{Working Hours}}{\text{Quarter Weekdays} \times 8} \times 100\%$
- **100% Serverless / Client-Side**:
  - No server or backend needed.
  - Automatically saves all timesheets to your browser's `localStorage`.
- **Export & Import**:
  - Export timesheet data to CSV (ready for Excel or Google Sheets).
  - Export & Import JSON backups for data portability across devices.
  - Dedicated **Export JSON** and **Import JSON** within Holiday Manager to export/import custom holiday schedules.
- **Customizable Settings**: Set your standard daily hours (default 8h), first day of the week (Monday or Sunday), and optional hourly rate.
- **Dark & Light Mode**: Built-in sleek dark and light themes with smooth transitions.
- **Print / PDF Friendly**: Clean print layout for annual reporting.

## 💻 How to Use

Simply open [`index.html`](index.html) in any modern web browser (Google Chrome, Firefox, Edge, Safari, Brave):

1. Double-click `index.html` or open it with your browser (`file:///...`).
2. Click any day to log your hours.
3. Click **Holidays** in the header toolbar to configure custom public holidays or load common presets.
4. Use the **Bulk Fill** button to populate standard workweeks quickly.
5. Export your data anytime as CSV or JSON.
