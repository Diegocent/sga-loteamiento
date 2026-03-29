"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Save, Edit, Check, X, Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useCatalogos } from "./useCatalogos";
import { usePermisos } from "@/hooks/usePermisos";
import { AccesoDenegado } from "@/components/AccesoDenegado";
import { FraccionesTab } from "./tabs/FraccionesTab";
import { LotesTab } from "./tabs/LotesTab";
import { ClientesTab } from "./tabs/ClientesTab";
import { VendedoresTab } from "./tabs/VendedoresTab";
import { CobradoresTab } from "./tabs/CobradoresTab";
import { ComisionesTab } from "./tabs/ComisionesTab";
import { UsuariosTab } from "./tabs/UsuariosTab";
import type { TabName } from "./types";

export function Catalogos() {
  const catalogos = useCatalogos();
  const { obtenerPermisosPantalla, loading: permisosLoading } = usePermisos();
  const {
    activeTab,
    setActiveTab,
    notification,
    dialogOpen,
    setDialogOpen,
    dialogMode,
    dialogTab,
    currentRecord,
    formData,
    deleteConfirmOpen,
    setDeleteConfirmOpen,
    updateConfirmOpen,
    setUpdateConfirmOpen,
    createConfirmOpen,
    setCreateConfirmOpen,
    confirmCreate,
    cancelCreate,
    closeDialog,
    handleDialogChange,
    handleDialogSave,
    handleDialogDelete,
    confirmUpdate,
    confirmDelete,
    openEdit,
  } = catalogos;

  // Obtener permisos para catálogos
  const permisosCatalogos = obtenerPermisosPantalla("catalogos");

  // Mostrar loading mientras verificamos permisos
  if (permisosLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </div>
    );
  }

  // Si no tiene permiso para listar, mostrar mensaje
  if (!permisosCatalogos.listar) {
    return <AccesoDenegado />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Administración de Base de Datos
        </h1>
        <p className="text-muted-foreground">
          Gestión de maestros y datos centralizados del sistema
        </p>
      </div>

      {notification.type && (
        <div className="fixed top-4 right-4 z-50 w-full max-w-sm px-4">
          <Alert
            className={
              notification.type === "success"
                ? "border border-green-600 bg-green-50"
                : undefined
            }
            variant={notification.type === "error" ? "destructive" : "default"}
          >
            {notification.type === "success" ? (
              <Check className="size-4 text-green-700" />
            ) : (
              <X className="size-4 text-destructive" />
            )}
            <AlertTitle>
              {notification.title ??
                (notification.type === "success" ? "Proceso Completado" : "Error")}
            </AlertTitle>
            <AlertDescription>{notification.message}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Modal dialog used for View / Edit across catalog tabs */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(v) => (v ? setDialogOpen(true) : closeDialog())}
      >
        {dialogOpen && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {dialogMode === "view" ? "Ver" : "Editar"} {dialogTab}
              </DialogTitle>
              <DialogDescription>
                {dialogMode === "view"
                  ? "Vista detallada del registro"
                  : "Edite los campos y guarde los cambios"}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2 max-h-96 overflow-auto mt-4">
              {formData && Object.keys(formData).length > 0 ? (
                Object.keys(formData).map((k) => {
                  const val = formData[k];
                  if (k === "id") {
                    return (
                      <div
                        key={k}
                        className="flex items-center justify-between"
                      >
                        <Label className="text-sm">ID</Label>
                        <div className="text-sm">{String(val)}</div>
                      </div>
                    );
                  }
                  if (typeof val === "boolean") {
                    return (
                      <div
                        key={k}
                        className="flex items-center justify-between"
                      >
                        <Label className="text-sm">{k}</Label>
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          disabled={dialogMode === "view"}
                          onChange={(e) =>
                            handleDialogChange(k, e.target.checked)
                          }
                        />
                      </div>
                    );
                  }
                  if (typeof val === "object") {
                    return (
                      <div key={k} className="space-y-1">
                        <Label className="text-sm">{k}</Label>
                        <Textarea value={JSON.stringify(val)} readOnly />
                      </div>
                    );
                  }
                  return (
                    <div key={k} className="space-y-1">
                      <Label className="text-sm">{k}</Label>
                      {dialogMode === "view" ? (
                        <Input value={val ?? ""} readOnly />
                      ) : (
                        <Input
                          value={formData[k] ?? ""}
                          onChange={(e) =>
                            handleDialogChange(k, e.target.value)
                          }
                        />
                      )}
                    </div>
                  );
                })
              ) : (
                <div>No hay datos para mostrar</div>
              )}
            </div>

            <DialogFooter className="mt-4">
              <div className="flex gap-2">
                {dialogMode === "edit" ? (
                  <>
                    <Button variant="outline" onClick={closeDialog}>
                      Cancelar
                    </Button>
                    <Button onClick={handleDialogSave}>
                      <Save className="mr-2 h-4 w-4" /> Guardar
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="outline" onClick={closeDialog}>
                      Cerrar
                    </Button>
                    <Button
                      onClick={() => openEdit(dialogTab || "fracciones", currentRecord)}
                    >
                      <Edit className="mr-2 h-4 w-4" /> Editar
                    </Button>
                  </>
                )}
                <Button variant="destructive" onClick={handleDialogDelete}>
                  Eliminar
                </Button>
              </div>
            </DialogFooter>
            <DialogClose />
          </DialogContent>
        )}
      </Dialog>

      {/* Delete confirmation modal */}
      <Dialog
        open={deleteConfirmOpen}
        onOpenChange={(v) =>
          v ? setDeleteConfirmOpen(true) : setDeleteConfirmOpen(false)
        }
      >
        {deleteConfirmOpen && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar eliminación</DialogTitle>
              <DialogDescription>
                ¿Está seguro que quiere eliminar ese registro?
              </DialogDescription>
            </DialogHeader>

            <DialogFooter>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setDeleteConfirmOpen(false)}
                >
                  No
                </Button>
                <Button variant="destructive" onClick={confirmDelete}>
                  Sí, eliminar
                </Button>
              </div>
            </DialogFooter>
            <DialogClose />
          </DialogContent>
        )}
      </Dialog>

      {/* Update confirmation modal */}
      <Dialog
        open={updateConfirmOpen}
        onOpenChange={(v) =>
          v ? setUpdateConfirmOpen(true) : setUpdateConfirmOpen(false)
        }
      >
        {updateConfirmOpen && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar actualización</DialogTitle>
              <DialogDescription>
                ¿Está seguro que desea actualizar el registro?
              </DialogDescription>
            </DialogHeader>

            <DialogFooter>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setUpdateConfirmOpen(false)}
                >
                  No
                </Button>
                <Button onClick={confirmUpdate}>Sí, actualizar</Button>
              </div>
            </DialogFooter>
            <DialogClose />
          </DialogContent>
        )}
      </Dialog>

      {/* Alta de registro (catálogos): confirmar antes de insertar */}
      <Dialog
        open={createConfirmOpen}
        onOpenChange={(v) => {
          if (v) setCreateConfirmOpen(true);
          else cancelCreate();
        }}
      >
        {createConfirmOpen && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar alta</DialogTitle>
              <DialogDescription>
                ¿Está seguro de que desea guardar este nuevo registro? Los datos se enviarán al servidor.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <div className="flex gap-2">
                <Button variant="outline" type="button" onClick={cancelCreate}>
                  Cancelar
                </Button>
                <Button type="button" onClick={() => void confirmCreate()}>
                  Sí, guardar
                </Button>
              </div>
            </DialogFooter>
            <DialogClose />
          </DialogContent>
        )}
      </Dialog>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabName)}>
        <TabsList className="grid w-full grid-cols-7">
          <TabsTrigger value="fracciones">Fracciones</TabsTrigger>
          <TabsTrigger value="lotes">Lotes</TabsTrigger>
          <TabsTrigger value="clientes">Clientes</TabsTrigger>
          <TabsTrigger value="vendedores">Vendedores</TabsTrigger>
          <TabsTrigger value="cobradores">Cobradores</TabsTrigger>
          <TabsTrigger value="comisiones">Comisiones</TabsTrigger>
          <TabsTrigger value="usuarios">Usuarios</TabsTrigger>
        </TabsList>

        <TabsContent value="fracciones" className="space-y-6">
          <FraccionesTab catalogos={catalogos} permisos={permisosCatalogos} />
        </TabsContent>

        <TabsContent value="lotes" className="space-y-6">
          <LotesTab catalogos={catalogos} permisos={permisosCatalogos} />
        </TabsContent>

        <TabsContent value="clientes" className="space-y-6">
          <ClientesTab catalogos={catalogos} permisos={permisosCatalogos} />
        </TabsContent>

        <TabsContent value="vendedores" className="space-y-6">
          <VendedoresTab catalogos={catalogos} permisos={permisosCatalogos} />
        </TabsContent>

        <TabsContent value="cobradores" className="space-y-6">
          <CobradoresTab catalogos={catalogos} permisos={permisosCatalogos} />
        </TabsContent>

        <TabsContent value="comisiones" className="space-y-6">
          <ComisionesTab catalogos={catalogos} permisos={permisosCatalogos} />
        </TabsContent>

        <TabsContent value="usuarios" className="space-y-6">
          <UsuariosTab catalogos={catalogos} permisos={permisosCatalogos} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
