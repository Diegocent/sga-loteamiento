import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FraccionesTab } from "./FraccionesTab";

vi.mock("@/components/AppDataGrid", () => ({
  AppDataGrid: () => <div data-testid="grid" />,
}));

vi.mock("@/services/api", () => ({
  apiService: {
    updateFraccion: vi.fn(),
    getFracciones: vi.fn().mockResolvedValue([]),
  },
}));

function buildCatalogosMock() {
  return {
    showForm: { fracciones: false },
    fracciones: [],
    formMode: "create",
    fraccionDepartamento: "",
    setFraccionDepartamento: vi.fn(),
    fraccionDistrito: "",
    setFraccionDistrito: vi.fn(),
    distritoOptions: [],
    setDistritoOptions: vi.fn(),
    fraccionPorAdministracion: false,
    setFraccionPorAdministracion: vi.fn(),
    fraccionPorVenta: false,
    setFraccionPorVenta: vi.fn(),
    currentRecord: null,
    setShowForm: vi.fn(),
    setFormMode: vi.fn(),
    setFracciones: vi.fn(),
    setUpdateTarget: vi.fn(),
    setUpdateConfirmOpen: vi.fn(),
    handleAgregar: vi.fn(),
    handleCancelar: vi.fn(),
    handleCreate: vi.fn(),
    getColumnsFor: vi.fn().mockReturnValue([]),
    showNotification: vi.fn(),
  };
}

describe("FraccionesTab", () => {
  it("oculta boton agregar cuando permiso agregar=false", () => {
    render(
      <FraccionesTab
        catalogos={buildCatalogosMock() as any}
        permisos={{ listar: true, agregar: false, ver: true, editar: true, eliminar: true }}
      />
    );

    expect(screen.queryByText("Agregar Fracción")).toBeNull();
  });
});
