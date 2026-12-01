// Interruptores de funciones del dashboard.
//
// PROMOCION_HABILITADA: muestra el botón "Promover grado", la columna y el
// filtro "Resultado" y la selección para aprobar/reprobar en lote.
// Se deja en false después de promover para evitar promociones por error.
// Al cierre del próximo año lectivo, cámbielo a true, marque los resultados,
// promueva y vuelva a dejarlo en false.
export const PROMOCION_HABILITADA = false;

// Logo de la sede (frontend/public/logo-sede.png). BASE_URL = '/DASHBOARD/'.
export const LOGO_URL = `${import.meta.env.BASE_URL}logo-sede.png`;
