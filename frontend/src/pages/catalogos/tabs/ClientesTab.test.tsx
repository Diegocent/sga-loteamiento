import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClientesTab } from "./ClientesTab";

vi.mock("@/components/AppDataGrid", () => ({
  AppDataGrid: () => <div data-testid="grid" />,
}));

vi.mock("@/services/api", () => ({
  apiService: {
    updateCliente: vi.fn(),
    getClientes: vi.fn().mockResolvedValue([]),
  },
}));

function buildCatalogosMock() {
  return {
    showForm: { clientes: true },
    clientes: [],
    paises: [],
    formMode: "create",
    clientePais: "",
    setClientePais: vi.fn(),
    clienteEstadoCivil: "",
    setClienteEstadoCivil: vi.fn(),
    clienteSexo: "",
    setClienteSexo: vi.fn(),
    clienteCodigo: "",
    currentRecord: null,
    setShowForm: vi.fn(),
    setFormMode: vi.fn(),
    setClientes: vi.fn(),
    setUpdateTarget: vi.fn(),
    setUpdateConfirmOpen: vi.fn(),
    handleAgregar: vi.fn(),
    handleCancelar: vi.fn(),
    handleCreate: vi.fn(),
    getValue: vi.fn(),
    getColumnsFor: vi.fn().mockReturnValue([]),
    showNotification: vi.fn(),
  };
}

describe("ClientesTab", () => {
  it("muestra 'Titulo' como campo opcional (sin asterisco)", () => {
    render(<ClientesTab catalogos={buildCatalogosMock() as any} />);

    const label = screen.getByText("Título");
    expect(label).toBeTruthy();
    expect(label.textContent).toBe("Título");
  });

  it("solo Nombre y C.I. son obligatorios (Apellido, País, Estado Civil y Sexo son opcionales)", () => {
    render(<ClientesTab catalogos={buildCatalogosMock() as any} />);

    // Campos opcionales: la etiqueta incluye "(opcional)".
    for (const campo of [/Apellido/, /País/, /Estado Civil/, /Sexo/]) {
      const labels = screen.getAllByText(campo);
      expect(labels.length).toBeGreaterThan(0);
      expect(labels[0].textContent?.toLowerCase()).toContain("opcional");
    }
  });
});
