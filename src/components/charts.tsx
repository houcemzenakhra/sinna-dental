"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend, PieChart, Pie, Cell } from "recharts";

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const label = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1] ?? m;
const k = (v: number) => (v >= 1000 ? `${Math.round(v / 1000)} k` : `${v}`);
const da = (v: number) => `${new Intl.NumberFormat("fr-FR").format(v).replace(/ | /g, " ")} DA`;

function Tip({ active, payload, label: l }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-strong px-3 py-2 text-xs">
      <p className="mb-1 font-bold text-ink-900">{l}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-ink-600">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name} : <b className="text-ink-900">{da(p.value)}</b>
        </p>
      ))}
    </div>
  );
}

export function RevenueArea({ data }: { data: { m: string; paid: number; billed: number }[] }) {
  const d = data.map((x) => ({ ...x, label: label(x.m) }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={d} margin={{ left: -10, right: 8, top: 10 }}>
        <defs>
          <linearGradient id="gPaid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0fa394" stopOpacity={0.45} /><stop offset="1" stopColor="#0fa394" stopOpacity={0} /></linearGradient>
          <linearGradient id="gBilled" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff7a6b" stopOpacity={0.25} /><stop offset="1" stopColor="#ff7a6b" stopOpacity={0} /></linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 6" stroke="#cfdbdb" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "#5f7c7d", fontSize: 12 }} />
        <YAxis tickFormatter={k} tickLine={false} axisLine={false} tick={{ fill: "#7c9898", fontSize: 11 }} />
        <Tooltip content={<Tip />} />
        <Area name="Soins réalisés" type="monotone" dataKey="billed" stroke="#ff7a6b" strokeWidth={2} fill="url(#gBilled)" animationDuration={1200} />
        <Area name="Encaissé" type="monotone" dataKey="paid" stroke="#0a8379" strokeWidth={2.5} fill="url(#gPaid)" animationDuration={1400} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ProfitBars({ data }: { data: { m: string; paid: number; expenses: number }[] }) {
  const d = data.map((x) => ({ label: label(x.m), Encaissé: x.paid, Dépenses: x.expenses }));
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={d} margin={{ left: -10, right: 8, top: 10 }} barGap={4}>
        <CartesianGrid strokeDasharray="3 6" stroke="#cfdbdb" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "#5f7c7d", fontSize: 12 }} />
        <YAxis tickFormatter={k} tickLine={false} axisLine={false} tick={{ fill: "#7c9898", fontSize: 11 }} />
        <Tooltip content={<Tip />} cursor={{ fill: "rgba(15,163,148,0.06)" }} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="Encaissé" fill="#0fa394" radius={[8, 8, 0, 0]} animationDuration={1000} />
        <Bar dataKey="Dépenses" fill="#ff7a6b" radius={[8, 8, 0, 0]} animationDuration={1200} />
      </BarChart>
    </ResponsiveContainer>
  );
}

const PIE = ["#0a8379", "#27bfad", "#2aeccf", "#ff7a6b", "#ffa89c", "#10544f", "#95ecdd", "#f8553f"];
export function CategoryDonut({ data }: { data: { name: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={62} outerRadius={100} paddingAngle={3} stroke="none" animationDuration={1100}>
          {data.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
        </Pie>
        <Tooltip content={<Tip />} />
        <Legend iconType="circle" layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
