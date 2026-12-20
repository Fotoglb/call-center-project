<template>
  <div v-if="isLoading" class="flex items-center justify-center py-24 text-sm text-gray-400">
    ...جارٍ تحميل بيانات لوحة التحكم
  </div>

  <div v-else-if="loadError" class="flex flex-col items-center justify-center gap-3 py-24 text-center">
    <p class="text-sm text-red-500">{{ loadError?.message || 'تعذر تحميل بيانات لوحة التحكم' }}</p>
    <button
      class="text-xs text-white bg-gray-900 rounded-lg px-4 py-2 cursor-pointer hover:bg-gray-700 transition-colors"
      @click="loadDashboard"
    >
      إعادة المحاولة
    </button>
  </div>

  <div v-else class="space-y-6">
    <!-- Stats Row -->
    <div class="dashboard-stats" dir="rtl">
      <div
        v-for="stat in stats"
        :key="stat.label"
        class="dashboard-stat"
      >
        <div class="dashboard-stat-icon" :style="{ color: stat.color, backgroundColor: stat.background }">
          <component :is="stat.icon" :size="20" :stroke-width="1.5" aria-hidden="true" />
        </div>
        <div class="dashboard-stat-copy">
          <p class="dashboard-stat-value" :title="String(stat.value)"><bdi>{{ stat.value }}</bdi></p>
          <p class="dashboard-stat-label" :title="stat.label">{{ stat.label }}</p>
          <p class="dashboard-stat-sub" :title="stat.sub">{{ stat.sub }}</p>
        </div>
      </div>
    </div>

    <!-- Charts Row 1 -->
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <!-- Line Chart -->
      <div class="order-2 flex min-w-0 flex-col rounded-xl bg-gray-50 px-4 pt-4 sm:px-6 sm:pt-6 lg:order-0 lg:col-span-2">
        <div class="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold text-gray-900">أداء المبيعات الأسبوعي</h3>
            <p class="text-xs text-gray-400 mt-0.5">العملاء الجدد و المكالمات - آخر 7 أيام</p>
          </div>
          <div class="flex items-center gap-4 text-xs text-gray-500" dir="ltr">
            <span class="flex items-center gap-1.5" dir="rtl">
              <span class="h-1 w-7 rounded-full bg-indigo-500"></span>
              المكالمات
            </span>
            <span class="flex items-center gap-1.5" dir="rtl">
              <span class="h-1 w-7 rounded-full bg-pink-400"></span>
              عملاء جدد
            </span>
          </div>
        </div>
        <div v-if="weeklyPerformance.labels.length" class="relative min-h-52 min-w-0 flex-1">
          <Line :data="lineChartData" :options="lineChartOptions" />
        </div>
        <p v-else role="status" class="text-xs text-gray-400">{{ weeklyMessage }}</p>
      </div>

      <!-- Right Column -->
      <div class="order-1 flex flex-col gap-4 lg:order-0">
        <!-- Donut Chart -->
        <div class="flex h-[450px] min-w-0 flex-col overflow-hidden rounded-2xl bg-white px-4 pt-4 sm:px-6 sm:pt-6">
          <div class="mb-4 shrink-0">
            <h3 class="text-lg font-bold leading-[26px] text-gray-900">توزيع مصادر العملاء</h3>
            <p class="mt-1 text-xs text-gray-400">هذا الشهر</p>
          </div>
          <div class="flex min-h-0 min-w-0 flex-1 flex-col items-center gap-4 overflow-hidden">
            <div class="relative mt-2 mb-3 h-40 w-40 shrink-0">
              <Doughnut v-if="donutLegend.length" :data="donutChartData" :options="donutChartOptions" />
              <p v-else role="status" class="flex h-full items-center justify-center text-xs text-gray-400">{{ sourceMessage }}</p>
            </div>
            <ul tabindex="0" aria-label="مصادر العملاء" class="min-h-0 w-full flex-1 space-y-3 overflow-y-auto overscroll-contain pe-1.5 text-xs [scrollbar-width:thin] [scrollbar-gutter:stable]">
              <li
                v-for="item in donutLegend"
                :key="item.sourceId ?? item.label"
                class="flex items-center justify-between gap-2"
              >
                <span class="flex items-center gap-1.5">
                  <span
                    class="w-2.5 h-2.5 rounded-full shrink-0"
                    :style="{ background: item.color }"
                  />
                  {{ item.label }}
                </span>
                <span v-if="item.percent != null" class="text-gray-500 font-medium">{{ item.percent }}%</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <!-- Charts Row 2 — Area Chart full width -->
    <div class="bg-gray-50 rounded-xl p-5">
      <div class="flex items-start justify-between mb-4">
        <div>
          <h3 class="text-sm font-semibold text-gray-900">أداء فريق المبيعات</h3>
          <p class="text-xs text-gray-400 mt-0.5">المكالمات والتحويلات لكل موظف - آخر 7 أيام</p>
        </div>
        <button
          v-if="permissions.canOpen('/reports')"
          class="text-xs text-gray-500 border border-gray-200 rounded-lg px-3 py-1.5 hover:bg-white cursor-pointer"
          @click="router.push({ name: 'Reports' })"
        >
          عرض التقرير الكامل
        </button>
      </div>
      <div v-if="teamPerformance.labels.length" class="relative h-64 sm:h-72">
        <Line :data="areaChartData" :options="areaChartOptions" />
      </div>
      <p v-else role="status" class="text-xs text-gray-400">{{ teamMessage }}</p>
    </div>

    <!-- Bottom Row: Activity Log (RIGHT in RTL) + Upcoming Visits (LEFT in RTL) -->
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <!-- Activity Log — col-span-1 → RIGHT in RTL -->
      <div class="activity-panel flex h-[520px] min-h-0 flex-col rounded-2xl bg-white p-4 sm:p-5 lg:col-span-2">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h3 class="text-sm font-semibold text-gray-900">سجل النشاطات الأخيرة</h3>
            <p class="text-xs text-gray-400 mt-0.5">آخر التحديثات في الوقت الفعلي</p>
          </div>
          <span
            class="flex items-center gap-1.5 text-xs font-medium text-gray-500 bg-gray-100 rounded-md px-3 py-1.5"
          >
            مباشر
          </span>
        </div>
        <ul v-if="activities.length" class="activity-list dashboard-scroll-list min-h-0 flex-1" tabindex="0" aria-label="سجل النشاطات الأخيرة">
          <li v-for="activity in activities" :key="activity.id" class="activity-row">
            <div class="activity-icon" :class="activityStyle(activity.action).background">
              <component :is="activityStyle(activity.action).icon" :size="18" :class="activityStyle(activity.action).color" aria-hidden="true" />
            </div>
            <p class="activity-description">
              <span class="font-semibold text-gray-700">{{ activity.user }}</span>
              <span class="activity-description-text">{{ activity.description }}</span>
            </p>
            <div class="activity-time">
              <span>{{ activity.time }}</span>
              <Clock :size="15" aria-hidden="true" />
            </div>
          </li>
        </ul>
        <p v-else class="text-center text-xs text-gray-400 py-8">لا توجد نشاطات حتى الآن</p>
      </div>

      <!-- Upcoming Visits — col-span-2 → LEFT in RTL -->
      <div class="flex h-[520px] min-h-0 flex-col overflow-hidden rounded-xl bg-gray-50 p-5">
        <!-- Section header -->
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <div
              class="
            "
            >
              <h3 class="text-sm font-semibold text-gray-900">الزيارات القادمة</h3>
              <p v-if="visitHours != null" class="text-xs text-gray-400">خلال {{ visitHours }} ساعة</p>
            </div>
          </div>

          <button v-if="visitsHaveMore && (visitTotal == null || upcomingVisits.length < visitTotal)" :disabled="loadingVisits" @click="loadAllVisits" class="text-xs bg-gray-100 px-4 py-2 rounded-md cursor-pointer font-medium">
            {{ loadingVisits ? 'جارٍ التحميل...' : 'عرض الكل' }}
          </button>
        </div>

        <p v-if="visitError" role="alert" class="text-xs text-red-600">{{ visitError }}</p>
        <!-- Visit cards -->
        <ul v-if="upcomingVisits.length" class="dashboard-scroll-list min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <li
            v-for="visit in upcomingVisits"
            :key="visit.id"
            class="flex items-center gap-3 py-3 bg-white mb-2 px-2 rounded-lg transition-colors"
          >
            <!-- Customer info (RIGHT in RTL = first in DOM) -->
            <div class="flex-1">
              <p class="text-sm font-semibold text-gray-900">{{ visit.client }}</p>
              <p class="text-xs text-gray-400 my-2">{{ visit.type }}</p>

              <!-- Absolute time (MIDDLE) -->
              <div class="flex items-center gap-1 text-xs text-gray-400 shrink-0 min-w-22.5">
                <Clock :size="12" />
                <span>{{ visit.time }}</span>
              </div>
            </div>

            <!-- Countdown + status badge (LEFT in RTL = last in DOM) -->
            <div class="flex flex-col items-end justify-between self-stretch shrink-0">
              <span
                class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium"
                :class="visitStatusClass(visit.status)"
              >
                {{ visit.status }}
              </span>
              <span class="text-xs text-gray-500">{{ visit.agent }}</span>
            </div>
          </li>
        </ul>
        <p v-else class="text-center text-xs text-gray-400 py-8">لا توجد زيارات قادمة</p>
      </div>
    </div>
  </div>
</template>

<script setup>
  import { useAuthStore } from '@/stores/auth.store'
  const permissions = useAuthStore()
  import { ref, computed, onMounted, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { Clock, UserPlus, Phone, Star, CalendarDays, ChartNoAxesCombined, Award, UserRoundPlus, PhoneCall, MapPin, CalendarClock, CircleCheck, ShieldAlert, Pencil, NotebookPen } from '@lucide/vue'
  import { Line, Doughnut } from 'vue-chartjs'
  import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Filler,
    Tooltip,
    Legend,
    ArcElement
  } from 'chart.js'
  import { dashboardService } from '@/services/dashboard.service'
  import { reportsService } from '@/services/reports.service'

  ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Filler,
    Tooltip,
    Legend,
    ArcElement
  )

  const router = useRouter()


  const isLoading = ref(true)
  const loadError = ref(null)

  const stats = ref([])
  const weeklyPerformance = ref({ labels: [], calls: [], newCustomers: [] })
  const weeklyMessage = ref('جارٍ التحميل...')
  const teamMessage = ref('جارٍ التحميل...')
  const donutLegend = ref([])
  const sourceMessage = ref('')
  const teamPerformance = ref({ labels: [], calls: [], transfers: [] })
  import { dashboardReportRanges } from '@/utils/reportDates'
  const monthRange = dashboardReportRanges().month
  const todayDate = monthRange.dateTo
  const chartDate = ref(todayDate)
  watch(chartDate, async (end, _, onCleanup) => {
    let active = true
    onCleanup(() => { active = false })
    weeklyPerformance.value = { labels: [], calls: [], newCustomers: [] }
    weeklyMessage.value = 'جارٍ التحميل...'
    teamMessage.value = 'جارٍ التحميل...'
    donutLegend.value = []
    sourceMessage.value = 'لا توجد بيانات'
    teamPerformance.value = { labels: [], calls: [], transfers: [] }
    if (!end || end > todayDate) return
    const start = new Date(end + 'T00:00:00Z')
    start.setUTCDate(start.getUTCDate() - 6)
    const weekStart = start.toISOString().slice(0, 10)
    const week = { dateFrom: weekStart, dateTo: end, period: 'week' }
    sourceMessage.value = 'جارٍ التحميل...'
    const weekly = reportsService.getOverview(week)
    const monthly = reportsService.getOverview(monthRange)
    await Promise.allSettled([
      weekly.then(({ trend }) => {
        if (!active) return
        const rows = trend
        weeklyPerformance.value = {
          labels: rows.map(row => row.date),
          calls: rows.map(row => row.calls),
          newCustomers: rows.map(row => row.leads)
        }
        weeklyMessage.value = 'بيانات الأداء غير متاحة لهذه الفترة'
      }).catch(error => {
        if (active) weeklyMessage.value = error?.message || 'تعذّر تحميل أداء المبيعات'
      }),
      monthly.then(({ sources }) => {
        if (!active) return
        donutLegend.value = (sources.rows ?? []).map(row => ({
          sourceId: row.sourceId, label: row.name, color: row.color, percent: row.percent
        }))
        sourceMessage.value = 'لا توجد بيانات'
      }).catch(error => {
        if (active) sourceMessage.value = error?.message || 'تعذّر تحميل مصادر العملاء'
      }),
      reportsService.getEmployeePerformance(week).then(rows => {
        if (active) teamMessage.value = 'بيانات الأداء غير متاحة لهذه الفترة'
        if (active) teamPerformance.value = {
          labels: rows.map(row => row.name),
          calls: rows.map(row => row.calls),
          transfers: rows.map(row => row.conversions)
        }
      }).catch(error => {
        if (active) teamMessage.value = error?.message || 'تعذّر تحميل أداء فريق المبيعات'
      })
    ])
  }, { immediate: true })
  const activities = ref([])
  const upcomingVisits = ref([])
  const visitTotal = ref(null)
  const visitsHaveMore = ref(false)
  const visitHours = ref(null)
  const loadingVisits = ref(false)
  const visitError = ref('')
  let nextVisitPage = 1

  async function loadAllVisits() {
    if (loadingVisits.value) return
    loadingVisits.value = true
    visitError.value = ''
    try {
      const seen = new Set(upcomingVisits.value.map(visit => visit.id))
      while (visitTotal.value == null ? visitsHaveMore.value : seen.size < visitTotal.value) {
        const previousCount = seen.size
        const page = await dashboardService.getUpcomingVisits({ page: nextVisitPage, hours: visitHours.value })
        visitTotal.value = page.total ?? visitTotal.value
        for (const visit of page.items) {
          if (!seen.has(visit.id)) upcomingVisits.value.push(visit)
          seen.add(visit.id)
        }
        if (page.items.length < 10 || seen.size === previousCount) {
          visitsHaveMore.value = false
          break
        }
        nextVisitPage++
      }
    } catch (error) {
      visitError.value = error?.message || 'تعذّر تحميل بقية الزيارات. اضغط عرض الكل للمحاولة مجددًا.'
    } finally {
      loadingVisits.value = false
    }
  }
  function mapActivity(item) {
    const createdAt = Date.parse(item.createdAt)
    const elapsedMinutes = Number.isFinite(createdAt) ? Math.max(0, Math.floor((Date.now() - createdAt) / 60000)) : null
    const time = elapsedMinutes == null ? '—'
      : elapsedMinutes < 60 ? `${elapsedMinutes} د`
        : elapsedMinutes < 1440 ? `${Math.floor(elapsedMinutes / 60)} س`
          : `${Math.floor(elapsedMinutes / 1440)} ي`
    return {
      id: item.id,
      user: item.userId?.name ?? '—',
      action: item.action,
      description: item.description ?? '',
      time
    }
  }

  function activityStyle(action) {
    const event = String(action ?? '').toLowerCase()
    if (event.includes('unreachable')) return { icon: ShieldAlert, background: 'bg-red-50', color: 'text-red-500' }
    if (event === 'visit_done') return { icon: MapPin, background: 'bg-violet-50', color: 'text-violet-600' }
    if (event.includes('visit') && /(complete|done|finish)/.test(event)) return { icon: CircleCheck, background: 'bg-emerald-50', color: 'text-emerald-500' }
    if (event.includes('visit') && /(schedule|reschedule|creat|add|book)/.test(event)) return { icon: CalendarClock, background: 'bg-amber-50', color: 'text-amber-500' }
    if (event.includes('visit')) return { icon: MapPin, background: 'bg-violet-50', color: 'text-violet-600' }
    if (event === 'note_added') return { icon: NotebookPen, background: 'bg-amber-50', color: 'text-amber-500' }
    if (event.includes('call') && /(complete|success|answer)/.test(event)) return { icon: CircleCheck, background: 'bg-emerald-50', color: 'text-emerald-500' }
    if (event.includes('call')) return { icon: PhoneCall, background: 'bg-emerald-50', color: 'text-emerald-500' }
    if (event.includes('lead') && /(creat|add)/.test(event)) return { icon: UserRoundPlus, background: 'bg-blue-50', color: 'text-blue-600' }
    if (event.includes('lead')) return { icon: Pencil, background: 'bg-indigo-50', color: 'text-indigo-600' }
    return { icon: Pencil, background: 'bg-indigo-50', color: 'text-indigo-600' }
  }

  const lineChartData = computed(() => ({
    labels: weeklyPerformance.value.labels,
    datasets: [
      {
        label: 'المكالمات',
        data: weeklyPerformance.value.calls,
        borderColor: '#6366F1',
        backgroundColor: '#6366F1',
        borderWidth: 1.5,
        tension: 0.4,
        fill: false,
        pointRadius: 6,
        pointHoverRadius: 7,
        pointHitRadius: 12,
        pointBackgroundColor: '#6366F1',
        pointBorderColor: '#6366F1',
        pointBorderWidth: 0,
        clip: false
      },
      {
        label: 'عملاء جدد',
        data: weeklyPerformance.value.newCustomers,
        borderColor: '#F472B6',
        backgroundColor: '#F472B6',
        borderWidth: 1.5,
        tension: 0.4,
        fill: false,
        pointRadius: 6,
        pointHoverRadius: 7,
        pointHitRadius: 12,
        pointBackgroundColor: '#F472B6',
        pointBorderColor: '#F472B6',
        pointBorderWidth: 0,
        clip: false
      }
    ]
  }))

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 24, right: 8, left: 8 } },
    plugins: { legend: { display: false } },
    scales: {
      x: {
        offset: false,
        bounds: 'ticks',
        grid: { display: true, color: '#ECEEF2', lineWidth: 1, drawTicks: false },
        border: { display: false },
        ticks: { autoSkip: false, maxRotation: 0, minRotation: 0, font: { size: 11 }, color: '#9CA3AF' }
      },
      y: {
        min: 0,
        beginAtZero: true,
        grid: { display: true, color: '#ECEEF2', lineWidth: 1, drawTicks: false },
        border: { display: false },
        ticks: { maxTicksLimit: 5, precision: 0, font: { size: 11 }, color: '#9CA3AF' }
      }
    }
  }

  const donutChartData = computed(() => ({
    labels: donutLegend.value.map(i => i.label),
    datasets: [
      {
        data: donutLegend.value.map(i => i.percent),
        backgroundColor: donutLegend.value.map(i => i.color),
        borderWidth: 0,
        hoverOffset: 4
      }
    ]
  }))

  const donutChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: { legend: { display: false }, tooltip: { rtl: true, textDirection: 'rtl' } }
  }

  const areaChartData = computed(() => ({
    labels: teamPerformance.value.labels,
    datasets: [
      {
        label: 'المكالمات',
        data: teamPerformance.value.calls,
        borderColor: '#14B8A6',
        borderWidth: 2,
        tension: 0.5,
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHitRadius: 12
      },
      {
        label: 'التحويلات',
        data: teamPerformance.value.transfers,
        borderColor: '#F472B6',
        borderWidth: 2,
        tension: 0.5,
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHitRadius: 12
      }
    ]
  }))

  const areaChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 24, right: 8, left: 8 } },
    plugins: { legend: { display: true, rtl: true, labels: { font: { family: 'Tajawal' } } } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 11 }, color: '#9CA3AF' } },
      y: { beginAtZero: true, grace: '20%', grid: { color: '#ECEEF2' }, ticks: { precision: 0, maxTicksLimit: 12, font: { size: 11 }, color: '#9CA3AF' } }
    }
  }

  function visitStatusClass(status) {
    if (status === 'مؤكدة' || status === 'مجدولة') return 'bg-emerald-50 text-emerald-600'
    if (status === 'مباشر') return 'bg-blue-50 text-blue-600'
    if (status === 'قيد التأكيد' || status === 'pending') return 'bg-amber-50 text-amber-600'
    if (status === 'ملغي') return 'bg-red-50 text-red-500'
    return 'bg-gray-100 text-gray-500'
  }

  function initials(name) {
    return `${name.slice(0, 1)} ${name.slice(1, 2)}`
  }

  async function loadDashboard() {
    isLoading.value = true
    loadError.value = null
    try {
      const overview = await dashboardService.getOverview()
      const formatCount = value => value == null ? '—' : value
      stats.value = [
        { label: 'عملاء جدد', value: formatCount(overview.today.newLeads), sub: 'اليوم', icon: UserPlus, color: '#2563ff', background: '#eff6ff' },
        { label: 'مكالمات اليوم', value: formatCount(overview.today.totalCalls), sub: 'إجمالي مكالمات اليوم', icon: Phone, color: '#8b3dff', background: '#f5f1ff' },
        { label: 'عملاء مهتمون', value: formatCount(overview.leads.byStatus?.interested), sub: 'إجمالي المهتمين', icon: Star, color: '#ffad00', background: '#fffae9' },
        { label: 'زيارات اليوم', value: formatCount(overview.today.visits), sub: 'اليوم', icon: CalendarDays, color: '#00c88a', background: '#ecfcf5' },
        { label: 'إجمالي العملاء', value: formatCount(overview.leads.total), sub: 'العملاء المسجلون', icon: ChartNoAxesCombined, color: '#ff4057', background: '#fff1f3' },
        { label: 'إعادة الجدولة', value: formatCount(overview.rescheduleDueToday), sub: 'مستحقة اليوم', icon: Award, color: '#00b8d9', background: '#eafcfe' },
      ]
      activities.value = overview.recentActivity.map(mapActivity)
      visitHours.value = overview.visitHours
      upcomingVisits.value = overview.upcomingVisits.slice(0, 10)
      visitTotal.value = overview.visitTotal ?? null
      visitsHaveMore.value = visitTotal.value != null && upcomingVisits.value.length < visitTotal.value
      nextVisitPage = 1
      visitError.value = ''
      if (!upcomingVisits.value.length || visitsHaveMore.value) {
        try {
          const first = await dashboardService.getUpcomingVisits({ page: 1, limit: 10, hours: visitHours.value })
          if (first.items.length || !upcomingVisits.value.length) {
            upcomingVisits.value = first.items.slice(0, 10)
            visitTotal.value = first.total ?? overview.visitTotal ?? null
            visitsHaveMore.value = first.items.length >= 10
            nextVisitPage = 2
          }
        } catch (error) {
          if (!upcomingVisits.value.length) {
            visitError.value = error?.message || 'تعذّر تحميل الزيارات القادمة.'
          }
        }
      }
    } catch (err) {
      loadError.value = err
    } finally {
      isLoading.value = false
    }
  }

  onMounted(loadDashboard)
</script>

<style scoped>
.dashboard-stats {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 20px;
}
.dashboard-stat {
  min-width: 0;
  padding: 16px 20px 14px;
  container-type: inline-size;
  border-radius: 18px;
  background: #fff;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: start;
}
.dashboard-stat-icon {
  width: 38px;
  height: 38px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-bottom: 8px;
}
.dashboard-stat-copy { width: 100%; min-width: 0; }
.dashboard-stat-copy p { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dashboard-stat-value { font-size: clamp(20px, 20cqi, 26px); font-weight: 700; line-height: 1.25; color: #080808; font-variant-numeric: tabular-nums; }
.dashboard-stat-label { margin-top: 10px; font-size: clamp(12px, 11cqi, 16px); font-weight: 400; line-height: 1.4; color: #111; }
.dashboard-stat-sub { margin-top: 6px; font-size: clamp(10px, 8cqi, 11px); line-height: 1.5; color: #9caec4; }
@media (max-width: 1023px) {
  .dashboard-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
}
@media (max-width: 639px) {
  .dashboard-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .dashboard-stat { padding: 14px 16px 12px; }
}
.activity-list {
  overflow-y: auto;
  padding-inline: 4px 8px;
  overscroll-behavior: contain;
}
.dashboard-scroll-list {
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 transparent;
}
.dashboard-scroll-list::-webkit-scrollbar {
  display: block;
  width: 3px;
}
.dashboard-scroll-list::-webkit-scrollbar-track {
  background: transparent;
}
.dashboard-scroll-list::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 9999px;
}
.dashboard-scroll-list::-webkit-scrollbar-button {
  display: none;
}
.activity-row {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) 64px;
  align-items: center;
  gap: 8px;
  min-height: 56px;
}
.activity-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.activity-description { min-width: 0; color: #999; font-size: 13px; line-height: 1.6; }
.activity-description-text { margin-inline-start: 0.4em; }
.activity-time { display: flex; align-items: center; justify-content: flex-end; gap: 6px; color: #999; white-space: nowrap; font-size: 12px; }
@media (max-width: 639px) {
  .activity-row { grid-template-columns: 34px minmax(0, 1fr) 50px; gap: 6px; min-height: 50px; }
  .activity-icon { width: 34px; height: 34px; border-radius: 9px; }
  .activity-description { font-size: 11px; }
  .activity-time { gap: 4px; font-size: 11px; }
}
</style>
