// src/components/ChartsSection.js
import React, { useMemo, useState } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Grid,
  Box,
  Select,
  MenuItem,
  FormControl,
  Chip,
} from '@mui/material';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';

const COLORS = ['#22C55E', '#0EA5E9', '#6366F1', '#F97316', '#EC4899', '#10B981'];

const formatCurrency = (amount) =>
  `₹${Math.round(amount).toLocaleString('en-IN')}`;

const formatYAxis = (value) => {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
  return `₹${Math.round(value)}`;
};

const getStartDateForRange = (rangeKey) => {
  const now = new Date();
  const d = new Date(now);
  switch (rangeKey) {
    case '1m':
      d.setMonth(d.getMonth() - 1);
      break;
    case '3m':
      d.setMonth(d.getMonth() - 3);
      break;
    case '6m':
      d.setMonth(d.getMonth() - 6);
      break;
    case '12m':
      d.setFullYear(d.getFullYear() - 1);
      break;
    default:
      d.setMonth(d.getMonth() - 6);
  }
  d.setHours(0, 0, 0, 0);
  return d;
};

const monthShortNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const ChartsSection = ({ summary, transactions }) => {
  const [range, setRange] = useState('6m'); // '1m' | '3m' | '6m' | '12m'

  const { categoryData, trendData, totalInRange } = useMemo(() => {
    if (!Array.isArray(transactions)) {
      return {
        categoryData: [],
        trendData: [],
        totalInRange: 0,
      };
    }

    const startDate = getStartDateForRange(range);

    const expenses = transactions
      .filter((tx) => {
        const isDebit = (tx.type || '').toLowerCase() === 'debit';
        const date = tx.date ? new Date(tx.date) : null;
        return isDebit && date && date >= startDate;
      })
      .map((tx) => ({
        ...tx,
        date: new Date(tx.date),
        amount: Number(tx.amount) || 0,
        category: tx.category || 'Other',
      }));

    // ---- Category totals ----
    const catTotals = {};
    let total = 0;
    expenses.forEach((tx) => {
      const cat = tx.category || 'Other';
      const amt = Math.abs(tx.amount);
      catTotals[cat] = (catTotals[cat] || 0) + amt;
      total += amt;
    });

    const catArray = Object.entries(catTotals)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const top = catArray.slice(0, 5);
    const othersTotal = catArray.slice(5).reduce((sum, c) => sum + c.value, 0);
    if (othersTotal > 0) {
      top.push({ name: 'Others', value: othersTotal });
    }

    // ---- Monthly trend ----
    const trendMap = {};
    expenses.forEach((tx) => {
      const y = tx.date.getFullYear();
      const m = tx.date.getMonth();
      const key = `${y}-${m}`;
      trendMap[key] = (trendMap[key] || 0) + Math.abs(tx.amount);
    });

    const trendArray = Object.entries(trendMap)
      .map(([key, amount]) => {
        const [y, m] = key.split('-').map(Number);
        return {
          key,
          label: `${monthShortNames[m]} ${String(y).slice(-2)}`,
          amount,
        };
      })
      .sort((a, b) => (a.key > b.key ? 1 : -1));

    return {
      categoryData: top,
      trendData: trendArray,
      totalInRange: total,
    };
  }, [transactions, range]);

  const handleRangeChange = (event) => {
    setRange(event.target.value);
  };

  const rangeLabel = {
    '1m': 'This month',
    '3m': 'Last 3 months',
    '6m': 'Last 6 months',
    '12m': 'Last 12 months',
  }[range];

  return (
    <Grid container spacing={3}>
      {/* EXPENSE CATEGORIES */}
      <Grid item xs={12} md={6}>
        <Card
          elevation={2}
          sx={{
            borderRadius: 3,
            height: '100%',
          }}
        >
          <CardContent
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              pb: 2,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mb: 1.5,
              }}
            >
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  Expense Categories
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Where your money is going in {rangeLabel.toLowerCase()}.
                </Typography>
              </Box>

              <FormControl size="small" sx={{ minWidth: 130 }}>
                <Select
                  value={range}
                  onChange={handleRangeChange}
                  sx={{ fontSize: 13 }}
                >
                  <MenuItem value="1m">This month</MenuItem>
                  <MenuItem value="3m">Last 3 months</MenuItem>
                  <MenuItem value="6m">Last 6 months</MenuItem>
                  <MenuItem value="12m">Last 12 months</MenuItem>
                </Select>
              </FormControl>
            </Box>

            <Box
              sx={{
                display: 'flex',
                flexDirection: { xs: 'column', md: 'row' },
                alignItems: 'center',
                justifyContent: 'space-between',
                flexGrow: 1,
                gap: 2,
                mt: 1,
              }}
            >
              {/* Donut */}
              <Box sx={{ width: { xs: '100%', md: '50%' }, height: 260 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={index} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatCurrency(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </Box>

              {/* Legend */}
              <Box
                sx={{
                  width: { xs: '100%', md: '48%' },
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0.8,
                }}
              >
                {categoryData.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    No expenses found for the selected period.
                  </Typography>
                )}

                {categoryData.map((cat, index) => {
                  const percent =
                    totalInRange > 0
                      ? Math.round((cat.value / totalInRange) * 100)
                      : 0;
                  return (
                    <Box
                      key={cat.name}
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 13,
                        py: 0.4,
                      }}
                    >
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1,
                        }}
                      >
                        <Box
                          sx={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            backgroundColor:
                              COLORS[index % COLORS.length],
                          }}
                        />
                        <Typography variant="body2">
                          {cat.name}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography
                          variant="body2"
                          sx={{ fontWeight: 500 }}
                        >
                          {percent}% &nbsp; {formatCurrency(cat.value)}
                        </Typography>
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      {/* SPENDING TREND */}
      <Grid item xs={12} md={6}>
        <Card
          elevation={2}
          sx={{
            borderRadius: 3,
            height: '100%',
          }}
        >
          <CardContent
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              pb: 2,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mb: 1.5,
              }}
            >
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  Spending Trend
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  How your spending changed over time.
                </Typography>
              </Box>

              <Chip
                label={rangeLabel}
                size="small"
                variant="outlined"
                color="primary"
                sx={{ fontSize: 12 }}
              />
            </Box>

            <Box sx={{ width: '100%', height: 260 }}>
              {trendData.length === 0 ? (
                <Box
                  sx={{
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Typography variant="body2" color="text.secondary">
                    Not enough data to show a trend yet.
                  </Typography>
                </Box>
              ) : (
                <ResponsiveContainer>
                  <LineChart
                    data={trendData}
                    margin={{ top: 10, right: 20, left: -5, bottom: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" />
                    <YAxis tickFormatter={formatYAxis} />
                    <Tooltip formatter={(v) => formatCurrency(v)} />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="amount"
                      name="Amount spent"
                      stroke="#4F46E5"
                      strokeWidth={2.3}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </Box>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );
};

export default ChartsSection;
