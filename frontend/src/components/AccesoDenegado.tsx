"use client";

import { ShieldX, ArrowLeft, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";

interface AccesoDenegadoProps {
  titulo?: string;
  mensaje?: string;
  mostrarBotonVolver?: boolean;
  mostrarBotonInicio?: boolean;
}

export function AccesoDenegado({
  titulo = "Acceso Denegado",
  mensaje = "No tiene permisos para acceder a esta sección. Por favor, contacte al administrador si cree que esto es un error.",
  mostrarBotonVolver = true,
  mostrarBotonInicio = true,
}: AccesoDenegadoProps) {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <ShieldX className="h-8 w-8 text-destructive" />
          </div>
          <CardTitle className="text-2xl">{titulo}</CardTitle>
          <CardDescription className="text-base">{mensaje}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            {mostrarBotonVolver && (
              <Button
                variant="outline"
                onClick={() => navigate(-1)}
                className="gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Volver
              </Button>
            )}
            {mostrarBotonInicio && (
              <Button
                variant="default"
                onClick={() => navigate("/")}
                className="gap-2"
              >
                <Home className="h-4 w-4" />
                Ir al Inicio
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
