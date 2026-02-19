import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import {
  Card,
  CardContent,
  Typography,
  Grid,
  Box,
  CircularProgress,
  Chip,
  Divider,
} from '@mui/material';
import {
  PieChart,
  Pie,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';

const MLInsights = () => {
  const { user } = useAuth();

  const [forecast, setForecast] = useState({
    nextWeekExpense: 0,
    nextMonthExpense: 0,
    weeklyAccuracy: 0,
    monthlyAccuracy: 0,
  });
  const [tips, setTips] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [monthlyTrend, setMonthlyTrend] = useState([]);
  const [loading, setLoading] = useState(true);

  const COLORS = ['#6366F1', '#22C55E', '#F97316', '#EC4899', '#0EA5E9', '#9CA3AF'];

  // Only show top 5 categories + "Others"
  const topCategoryData = useMemo(() => {
    if (!categoryData || categoryData.length === 0) return [];
    const sorted = [...categoryData].sort((a, b) => b.value - a.value);
    const top = sorted.slice(0, 5);
    const othersTotal = sorted.slice(5).reduce((sum, c) => sum + c.value, 0);
    if (othersTotal > 0) {
      top.push({ name: 'Others', value: othersTotal });
    }
    return top;
  }, [categoryData]);

  // Trend compared to last month
  const monthTrendStats = useMemo(() => {
    if (!monthlyTrend || monthlyTrend.length === 0) {
      return { last: 0, percentDiff: 0, direction: 'flat', predicted: 0 };
    }
    const last = monthlyTrend[monthlyTrend.length - 1].amount || 0;
    const predicted = forecast.nextMonthExpense || 0;
    const diff = predicted - last;
    const percentDiff = last ? (diff / last) * 100 : 0;

    let direction = 'flat';
    if (percentDiff > 5) direction = 'up';
    else if (percentDiff < -5) direction = 'down';

    return { last, percentDiff, direction, predicted };
  }, [monthlyTrend, forecast.nextMonthExpense]);

  const trendColor =
    monthTrendStats.direction === 'up'
      ? '#DC2626'
      : monthTrendStats.direction === 'down'
      ? '#16A34A'
      : '#6B7280';

  const trendIcon =
    monthTrendStats.direction === 'up'
      ? '🔺'
      : monthTrendStats.direction === 'down'
      ? '🔻'
      : '▪';

  const trendWord =
    monthTrendStats.direction === 'up'
      ? 'higher'
      : monthTrendStats.direction === 'down'
      ? 'lower'
      : 'similar';

  // Summary line text at top
  const summaryText = useMemo(() => {
    if (!monthTrendStats.last || !monthTrendStats.predicted) {
      return 'We’re still learning from your transactions. Add more expenses to get better predictions.';
    }

    const absPct = Math.abs(monthTrendStats.percentDiff).toFixed(1);

    if (monthTrendStats.direction === 'flat' || absPct === '0.0') {
      return 'Your next month’s expense is expected to be similar to last month.';
    }

    const dirWord =
      monthTrendStats.direction === 'up' ? 'higher' : 'lower';

    return `Your next month’s expense is about ${absPct}% ${dirWord} than last month.`;
  }, [monthTrendStats]);

  useEffect(() => {
    if (!user) return;

    const loadML = async () => {
      setLoading(true);
      const token = localStorage.getItem('token');

      // 1) FORECAST
      try {
        const forecastRes = await axios.get('/api/ml/forecast', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const fData = forecastRes.data || {};

        if (fData.message && fData.message.toLowerCase().includes('no')) {
          setForecast({
            nextWeekExpense: 0,
            nextMonthExpense: 0,
            weeklyAccuracy: 0,
            monthlyAccuracy: 0,
          });
        } else {
          setForecast({
            nextWeekExpense: Number(fData.nextWeekExpense || 0),
            nextMonthExpense: Number(fData.nextMonthExpense || 0),
            weeklyAccuracy: Number(fData.weeklyAccuracy || 0),
            monthlyAccuracy: Number(fData.monthlyAccuracy || 0),
          });
        }
      } catch (err) {
        console.error('Forecast error:', err);
      }

      // 2) SAVING TIPS
      try {
        const tipsRes = await axios.post(
          '/api/ml/saving-tips',
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const tData = tipsRes.data || {};
        setTips(tData.tips || []);
      } catch (err) {
        console.error('Saving-tips error:', err);
        setTips([]);
      }

      // 3) INSIGHTS FOR CHARTS
      try {
        const insightsRes = await axios.get('/api/ml/insights', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const iData = insightsRes.data?.data || {};

        setCategoryData(
          (iData.categoryDistribution || []).map((c) => ({
            name: c.name,
            value: Number(c.value) || 0,
          }))
        );

        setMonthlyTrend(
          (iData.spendingPatterns || []).map((m) => ({
            month: m.name,
            amount: Number(m.spending) || 0,
          }))
        );
      } catch (err) {
        console.error('Insights error:', err);
        setCategoryData([]);
        setMonthlyTrend([]);
      }

      setLoading(false);
    };

    loadML();
  }, [user]);

  const formatCurrency = (amount) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Number.isFinite(amount) ? amount : 0);

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: '70vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: '#f3f4f6',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ bgcolor: '#f3f4f6', minHeight: '100vh', py: 4 }}>
      {/* 🔵 Full-width container now */}
      <Box sx={{ width: '100%', px: { xs: 2, md: 4 } }}>
        {/* Header + summary line */}
        <Box
          sx={{
            mb: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="h4" fontWeight={700} gutterBottom>
              ML Insights
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Smart expense predictions and spending patterns based on your past
              transactions.
            </Typography>
          </Box>
          <Chip
            label="AI Powered"
            color="primary"
            variant="outlined"
            sx={{ fontWeight: 500 }}
          />
        </Box>

        {/* Summary line */}
        <Box
          sx={{
            mb: 3,
            p: 1.5,
            borderRadius: 2,
            bgcolor: '#E5E7EB',
          }}
        >
          <Typography
            variant="body2"
            sx={{ color: trendColor, fontWeight: 500 }}
          >
            {trendIcon} {summaryText}
          </Typography>
        </Box>

        {/* Forecast Cards */}
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={12} md={6}>
            <Card
              elevation={3}
              sx={{
                borderRadius: 3,
                background:
                  'linear-gradient(135deg, rgba(99,102,241,0.12), rgba(14,165,233,0.06))',
                transition: 'all 0.15s ease-in-out',
                '&:hover': { boxShadow: 6, transform: 'translateY(-2px)' },
              }}
            >
              <CardContent>
                <Typography
                  color="text.secondary"
                  variant="overline"
                  display="block"
                >
                  NEXT WEEK&apos;S EXPENSE
                </Typography>
                <Typography variant="h5" sx={{ mt: 1 }}>
                  {formatCurrency(forecast.nextWeekExpense)}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 0.5 }}
                >
                  Model accuracy: {forecast.weeklyAccuracy || 0}%
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={6}>
            <Card
              elevation={3}
              sx={{
                borderRadius: 3,
                background:
                  'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(250,204,21,0.06))',
                transition: 'all 0.15s ease-in-out',
                '&:hover': { boxShadow: 6, transform: 'translateY(-2px)' },
              }}
            >
              <CardContent>
                <Typography
                  color="text.secondary"
                  variant="overline"
                  display="block"
                >
                  NEXT MONTH&apos;S EXPENSE
                </Typography>
                <Typography variant="h5" sx={{ mt: 1 }}>
                  {formatCurrency(forecast.nextMonthExpense)}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 0.5 }}
                >
                  Model accuracy: {forecast.monthlyAccuracy || 0}%
                </Typography>

                {monthTrendStats.last > 0 && (
                  <Typography
                    variant="body2"
                    sx={{ mt: 0.5, fontSize: 13, color: trendColor }}
                  >
                    {trendIcon}{' '}
                    {Math.abs(monthTrendStats.percentDiff).toFixed(1)}%{' '}
                    {trendWord} than last month
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Charts Row */}
        <Grid container spacing={3}>
          {/* Spending by Category (donut) */}
          <Grid item xs={12} md={6}>
            <Card elevation={3} sx={{ borderRadius: 3, height: '100%' }}>
              <CardContent>
                <Box sx={{ mb: 1.5 }}>
                  <Typography variant="h6" fontWeight={600}>
                    Spending by Category
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Top categories where your money goes.
                  </Typography>
                </Box>
                <Divider sx={{ mb: 2 }} />
                <Box sx={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <PieChart margin={{ top: 10, right: 10, bottom: 20, left: 10 }}>
                      <Pie
                        data={topCategoryData}
                        cx="50%"
                        cy="42%"
                        innerRadius={40}
                        outerRadius={80}
                        dataKey="value"
                        nameKey="name"
                        isAnimationActive={false}
                        label={({ percent }) =>
                          `${(percent * 100).toFixed(0)}%`
                        }
                      >
                        {topCategoryData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                      <Legend
                        layout="horizontal"
                        verticalAlign="bottom"
                        align="center"
                        wrapperStyle={{ fontSize: 12 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          {/* Monthly Trend Bar Chart */}
          <Grid item xs={12} md={6}>
            <Card elevation={3} sx={{ borderRadius: 3, height: '100%' }}>
              <CardContent>
                <Box sx={{ mb: 1.5 }}>
                  <Typography variant="h6" fontWeight={600}>
                    Monthly Spending Trend
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Track your total spending month over month.
                  </Typography>
                </Box>
                <Divider sx={{ mb: 2 }} />
                <Box sx={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <BarChart
                      data={monthlyTrend}
                      margin={{ top: 10, right: 10, left: 0, bottom: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar
                        dataKey="amount"
                        name="Amount spent"
                        fill="#6366F1"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Saving Tips */}
        {tips.length > 0 && (
          <Card elevation={3} sx={{ borderRadius: 3, mt: 3, mb: 2 }}>
            <CardContent>
              <Box sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="h6" fontWeight={600}>
                  💡 Personalized Saving Tips
                </Typography>
                <Chip
                  label="Based on your spending"
                  size="small"
                  variant="outlined"
                  color="primary"
                />
              </Box>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mb: 1.5 }}
              >
                Simple suggestions to help you manage your money better.
              </Typography>
              <Box component="ul" sx={{ pl: 3, mb: 0 }}>
                {tips.map((tip, index) => (
                  <Box
                    key={index}
                    component="li"
                    sx={{ mb: 0.75, fontSize: 14 }}
                  >
                    {tip}
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        )}
      </Box>
    </Box>
  );
};

export default MLInsights;
