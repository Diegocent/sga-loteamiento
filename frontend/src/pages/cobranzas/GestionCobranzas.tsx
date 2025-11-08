"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { PlusCircle, Download } from "lucide-react";

type Cobranza = {
  id: number;
  cliente: string;
  fecha: string;
  importe: number;
  estado: "pendiente" | "pagado" | "vencido";
};

const initial: Cobranza[] = [
  {
    id: 1,
    cliente: "ACME S.A.",
    fecha: "2024-10-01",
    importe: 1200.5,
    estado: "pendiente",
  },
  {
    id: 2,
    cliente: "Constructora XYZ",
    fecha: "2024-09-15",
    importe: 550.0,
    estado: "pagado",
  },
  {
    id: 3,
    cliente: "Inmobiliaria Uno",
    fecha: "2024-08-20",
    importe: 300.0,
    estado: "vencido",
  },
];

export function GestionCobranzas() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("todos");
  const data: Cobranza[] = initial;
  const [filtered, setFiltered] = useState<Cobranza[]>(initial);

  useEffect(() => {
    let res = data;
    if (status !== "todos") res = res.filter((r) => r.estado === status);
    if (q.trim()) {
      const low = q.toLowerCase();
      res = res.filter(
        (r) => r.cliente.toLowerCase().includes(low) || String(r.id) === q
      );
    }
    setFiltered(res);
  }, [data, q, status]);

  function exportar() {
    const csv = [
      "id,cliente,fecha,importe,estado",
      ...filtered.map(
        (f) => `${f.id},\"${f.cliente}\",${f.fecha},${f.importe},${f.estado}`
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cobranzas.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Gestión de Cobranzas</h1>
        <p className="text-muted-foreground">
          Listado y administración de cobranzas
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filtros</CardTitle>
          <CardDescription>Buscar y filtrar las cobranzas</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                placeholder="Buscar por cliente o ID"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="w-48">
              <Select defaultValue="todos" onValueChange={(v) => setStatus(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="pendiente">Pendientes</SelectItem>
                  <SelectItem value="pagado">Pagados</SelectItem>
                  <SelectItem value="vencido">Vencidos</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={() => setQ("")}>Limpiar</Button>
              <Button onClick={exportar} variant="outline">
                <Download className="mr-2 h-4 w-4" /> Exportar
              </Button>
              <Button>
                <PlusCircle className="mr-2 h-4 w-4" /> Nuevo
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Resultados</CardTitle>
          <CardDescription>
            Mostrando {filtered.length} registros
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-auto border-collapse">
              <thead>
                <tr className="text-left">
                  <th className="p-2 border-b">ID</th>
                  <th className="p-2 border-b">Cliente</th>
                  <th className="p-2 border-b">Fecha</th>
                  <th className="p-2 border-b">Importe</th>
                  <th className="p-2 border-b">Estado</th>
                  <th className="p-2 border-b">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="odd:bg-white even:bg-slate-50">
                    <td className="p-2 align-top">{r.id}</td>
                    <td className="p-2 align-top">{r.cliente}</td>
                    <td className="p-2 align-top">{r.fecha}</td>
                    <td className="p-2 align-top">${r.importe.toFixed(2)}</td>
                    <td className="p-2 align-top capitalize">{r.estado}</td>
                    <td className="p-2 align-top">
                      <div className="flex gap-2">
                        <Button size="sm">Ver</Button>
                        <Button size="sm" variant="outline">
                          Marcar Pago
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
