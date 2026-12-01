import { useState, useRef } from 'react';
import { Edit, Trash2, Plus, Search, Upload, Printer, Check, XCircle, GraduationCap } from 'lucide-react';
import * as XLSX from 'xlsx';
import StudentModal from './StudentModal';
import GroupManager from './GroupManager';
import DeleteMotivoModal from './DeleteMotivoModal';
import PromocionModal from './PromocionModal';
import { PROMOCION_HABILITADA } from '../config';
import { esNuevo, finNuevo, GRUPO_NUEVO_ID, GRUPO_NUEVO_NOMBRE, MESES_NUEVO } from '../utils/nuevos';

const RESULTADO_BADGE = {
  APROBADO: { label: 'Aprobado', cls: 'bg-green-100 text-green-700' },
  REPROBADO: { label: 'Reprobado', cls: 'bg-red-100 text-red-700' },
  GRADUADO: { label: 'Graduado', cls: 'bg-indigo-100 text-indigo-700' },
  PENDIENTE: { label: 'Pendiente', cls: 'bg-gray-100 text-gray-600' },
};
const resultadoDe = (s) => s.estadoAcademico || 'PENDIENTE';

const StudentTable = ({ students = [], groups = [], onAdd, onEdit, onDelete, onAddGroup, onUpdateGroup, onDeleteGroup, onSetEstado, onPromote, onUndoPromotion }) => {
  // Estados para filtros y paginación
  const [searchTerm, setSearchTerm] = useState('');
  const [filterGender, setFilterGender] = useState('todos');
  const [filterActive, setFilterActive] = useState('todos');
  const [selectedGrade, setSelectedGrade] = useState('todos');
  const [filterGroup, setFilterGroup] = useState('todos');
  const [filterDiscapacidad, setFilterDiscapacidad] = useState('todos');
  const [filterIdioma, setFilterIdioma] = useState('todos');
  const [filterCaminoSol, setFilterCaminoSol] = useState('todos');
  const [filterCaminoLuna, setFilterCaminoLuna] = useState('todos');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [groupManagerOpen, setGroupManagerOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState(null);
  const [importing, setImporting] = useState(false);
  const [filterResultado, setFilterResultado] = useState('todos');
  const [selectedIds, setSelectedIds] = useState([]);
  const [promocionOpen, setPromocionOpen] = useState(false);

  // Referencia al input file oculto
  const fileInputRef = useRef(null);

  // Obtener opciones únicas para filtros (manejo seguro de null/undefined)
  // Nota: Camino Sol y Camino Luna ya no se muestran como columnas en la tabla,
  // pero sus filtros se mantienen funcionando igual que antes.
  const discapacidadOpts = ['todos', ...new Set(students.map(s => s.discapacidad).filter(v => v))];
  const idiomaOpts = ['todos', ...new Set(students.map(s => s.idioma).filter(v => v))];
  const caminoSolOpts = ['todos', ...new Set(students.map(s => s.caminoSol).filter(v => v))];
  const caminoLunaOpts = ['todos', ...new Set(students.map(s => s.caminoLuna).filter(v => v))];
  const gradosUnicos = ['todos', ...new Set(students.map(s => s.grado).filter(v => v !== undefined))].sort((a,b) => a === 'todos' ? -1 : a - b);

  // Función para formatear fecha (DD/MM/YYYY)
  const formatFecha = (fechaStr) => {
    if (!fechaStr) return '—';
    try {
      const partes = fechaStr.split(' ')[0].split('-');
      if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`;
      const d = new Date(fechaStr);
      if (!isNaN(d)) return d.toLocaleDateString('es-ES');
      return fechaStr;
    } catch { return fechaStr; }
  };

  // Calcular edad
  const calcularEdad = (fechaNac) => {
    if (!fechaNac) return '—';
    try {
      const hoy = new Date();
      const nac = new Date(fechaNac.split(' ')[0]);
      if (isNaN(nac)) return '—';
      let edad = hoy.getFullYear() - nac.getFullYear();
      const m = hoy.getMonth() - nac.getMonth();
      if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
      return edad;
    } catch { return '—'; }
  };

  // Aplicar filtros
  const filtered = students.filter(s => {
    const fullName = `${s.apellidos || ''} ${s.nombres || ''}`.toLowerCase();
    const matchesSearch = fullName.includes(searchTerm.toLowerCase()) || (s.doc || '').includes(searchTerm);
    const matchesGender = filterGender === 'todos' || s.genero === filterGender;
    const matchesActive = filterActive === 'todos' || (filterActive === 'activo' ? s.activo : !s.activo);
    const matchesGrade = selectedGrade === 'todos' || s.grado === selectedGrade;
    const matchesGroup = filterGroup === 'todos' ||
      (filterGroup === GRUPO_NUEVO_ID ? esNuevo(s) : (s.gruposIds && s.gruposIds.includes(filterGroup)));
    const matchesDiscap = filterDiscapacidad === 'todos' || s.discapacidad === filterDiscapacidad;
    const matchesIdioma = filterIdioma === 'todos' || s.idioma === filterIdioma;
    const matchesCaminoSol = filterCaminoSol === 'todos' || s.caminoSol === filterCaminoSol;
    const matchesCaminoLuna = filterCaminoLuna === 'todos' || s.caminoLuna === filterCaminoLuna;
    const matchesResultado = filterResultado === 'todos' || resultadoDe(s) === filterResultado;
    return matchesSearch && matchesGender && matchesActive && matchesGrade && matchesGroup &&
           matchesDiscap && matchesIdioma && matchesCaminoSol && matchesCaminoLuna && matchesResultado;
  });

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Selección y resultado académico
  const toggleSelect = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const pageIds = paginated.map(s => s.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedIds.includes(id));
  const toggleSelectPage = () => setSelectedIds(prev => allPageSelected
    ? prev.filter(id => !pageIds.includes(id))
    : [...new Set([...prev, ...pageIds])]);
  const selectAllFiltered = () => setSelectedIds(filtered.map(s => s.id));

  const handleSetEstado = async (ids, estado) => {
    if (!onSetEstado || ids.length === 0) return;
    try {
      await onSetEstado(ids, estado);
      setSelectedIds([]);
    } catch { /* el error ya se muestra en App */ }
  };

  // Clic en el mismo estado lo devuelve a PENDIENTE
  const toggleResultado = (student, estado) => {
    handleSetEstado([student.id], resultadoDe(student) === estado ? 'PENDIENTE' : estado);
  };

  // Manejadores
  const handleEdit = (student) => {
    setEditingStudent(student);
    setModalOpen(true);
  };

  const handleDeleteClick = (student) => {
    setStudentToDelete(student);
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = (motivo) => {
    if (studentToDelete) {
      onDelete(studentToDelete.id, motivo);
      setDeleteModalOpen(false);
      setStudentToDelete(null);
    }
  };

  const handleSave = (studentData) => {
    if (editingStudent) {
      onEdit(studentData);
    } else {
      onAdd(studentData);
    }
    setModalOpen(false);
    setEditingStudent(null);
  };

  // =================== EXPORTAR / IMPRIMIR ===================
  // Imprime (u ofrece "Guardar como PDF") exactamente la lista filtrada
  // actual, sin paginar, en orientación horizontal para que quepan
  // todas las columnas en el ancho de la hoja.
  const handleExport = () => {
    window.print();
  };

  const nombreGrupos = (student) => {
    const nombres = (student.gruposIds || [])
      .map(gid => groups.find(g => g.id === gid)?.nombre)
      .filter(Boolean);
    if (esNuevo(student)) nombres.unshift(GRUPO_NUEVO_NOMBRE);
    return nombres.join(', ') || '—';
  };

  // =================== IMPORTAR EXCEL ===================
  const handleImportClick = () => {
    fileInputRef.current.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImporting(true);
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet);

      // Mapear columnas del Excel a campos de la base de datos
      for (const row of rows) {
        // Saltar filas vacías (sin documento, apellidos ni nombres)
        if (!row['Documento'] && !row['Apellidos'] && !row['Nombres']) continue;

        const estudiante = {
          id: `s${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          doc: String(row['Documento'] || ''),
          tipodoc: row['TipoDocumento'] || 'RC',
          apellidos: String(row['Apellidos'] || ''),
          nombres: String(row['Nombres'] || ''),
          eps: row['EPS'] || '',
          genero: row['Genero'] === 'F' ? 'FEMENINO' : 'MASCULINO',
          fechaNacimiento: row['FechaNacimiento'] 
          ? (() => {
              const val = row['FechaNacimiento'];
              // Si es un número (serial de Excel), convertirlo
              if (typeof val === 'number') {
                // Excel serial: días desde 1900-01-01 (con error de 1900)
                const utc_days = Math.floor(val - 25569);
                const utc_value = utc_days * 86400;
                const date_info = new Date(utc_value * 1000);
                return date_info.toISOString().split('T')[0];
              }
              // Si es cadena, intentar parsear
              if (typeof val === 'string') {
                const partes = val.split(' ')[0].split('-');
                if (partes.length === 3) {
                  // Ya está en formato YYYY-MM-DD
                  return val.split(' ')[0];
                }
                // Intentar con Date
                const d = new Date(val);
                if (!isNaN(d)) {
                  return d.toISOString().split('T')[0];
                }
                return '';
              }
              return '';
            })()
        : '',
          discapacidad: row['Discapacidad'] === 'SI' ? 'SI' : 'NO',
          activo: true,
          grado: parseInt(row['Grado']) || 0,
          idioma: row['Idioma'] === 'SI' ? 'SI' : 'NO',
          caminoSol: row['CaminoSol'] || '',
          caminoLuna: row['CaminoLuna'] || '',
          gruposIds: []
        };
        // Enviar al backend (o al estado local si usas API)
        await onAdd(estudiante);
      }
      alert('Datos importados correctamente');
    } catch (error) {
      console.error('Error al importar:', error);
      alert('Error al importar el archivo. Verifica el formato.');
    } finally {
      setImporting(false);
      e.target.value = ''; // reset input
    }
  };

  return (
    <div className="bg-white rounded-xl shadow overflow-hidden">
      {/* Estilos exclusivos para impresión/exportación */}
      <style>{`
        .print-area { display: none; }
        @media print {
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area { display: block !important; position: absolute; left: 0; top: 0; width: 100%; }
          @page { size: landscape; margin: 1cm; }
        }
      `}</style>

      <div className="p-4 border-b flex flex-wrap gap-3 justify-between items-center no-print">
        <h2 className="text-xl font-semibold text-gray-800">Lista de estudiantes</h2>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={handleImportClick}
            disabled={importing}
            className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2 disabled:opacity-50"
          >
            <Upload size={18} /> {importing ? 'Importando...' : 'Importar Excel'}
          </button>
          <button onClick={handleExport} className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2">
            <Printer size={18} /> Exportar / Imprimir
          </button>
          {PROMOCION_HABILITADA && (
            <button onClick={() => setPromocionOpen(true)} className="bg-indigo-100 hover:bg-indigo-200 text-indigo-800 px-3 py-2 rounded-lg text-sm flex items-center gap-2">
              <GraduationCap size={18} /> Promover grado
            </button>
          )}
          <button onClick={() => setGroupManagerOpen(true)} className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-3 py-2 rounded-lg text-sm">
            Gestionar grupos
          </button>
          <button onClick={() => { setEditingStudent(null); setModalOpen(true); }} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm">
            <Plus size={18} /> Agregar
          </button>
        </div>
      </div>

      {/* Input file oculto */}
      <input
        type="file"
        ref={fileInputRef}
        accept=".xlsx,.xls"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Filtros */}
      <div className="p-4 bg-gray-50 border-b flex flex-wrap gap-3 no-print">
        <div className="flex items-center gap-2 bg-white rounded-lg border px-3 py-1">
          <Search size={18} className="text-gray-400" />
          <input
            type="text"
            placeholder="Buscar..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="outline-none text-sm w-48 md:w-64"
          />
        </div>
        <select value={filterGender} onChange={(e) => setFilterGender(e.target.value)} className="border rounded-lg px-3 py-1 text-sm">
          <option value="todos">Género (todos)</option>
          <option value="MASCULINO">Masculino</option>
          <option value="FEMENINO">Femenino</option>
        </select>
        <select value={filterActive} onChange={(e) => setFilterActive(e.target.value)} className="border rounded-lg px-3 py-1 text-sm">
          <option value="todos">Estado (todos)</option>
          <option value="activo">Activos</option>
          <option value="inactivo">Inactivos</option>
        </select>
        <select value={selectedGrade} onChange={(e) => setSelectedGrade(e.target.value === 'todos' ? 'todos' : Number(e.target.value))} className="border rounded-lg px-3 py-1 text-sm">
          {gradosUnicos.map(g => (<option key={g} value={g}>{g === 'todos' ? 'Grado (todos)' : `Grado ${g}`}</option>))}
        </select>
        {PROMOCION_HABILITADA && (
          <select value={filterResultado} onChange={(e) => { setFilterResultado(e.target.value); setCurrentPage(1); }} className="border rounded-lg px-3 py-1 text-sm">
            <option value="todos">Resultado (todos)</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="APROBADO">Aprobado</option>
            <option value="REPROBADO">Reprobado</option>
            <option value="GRADUADO">Graduado</option>
          </select>
        )}
        <select value={filterGroup} onChange={(e) => setFilterGroup(e.target.value)} className="border rounded-lg px-3 py-1 text-sm">
          <option value="todos">Grupo (todos)</option>
          <option value={GRUPO_NUEVO_ID}>{GRUPO_NUEVO_NOMBRE} (últimos {MESES_NUEVO} meses)</option>
          {groups.map(g => (<option key={g.id} value={g.id}>{g.nombre}</option>))}
        </select>
        <select value={filterDiscapacidad} onChange={(e) => setFilterDiscapacidad(e.target.value)} className="border rounded-lg px-3 py-1 text-sm">
          {discapacidadOpts.map(op => <option key={op} value={op}>{op === 'todos' ? 'Discapacidad (todos)' : op}</option>)}
        </select>
        <select value={filterIdioma} onChange={(e) => setFilterIdioma(e.target.value)} className="border rounded-lg px-3 py-1 text-sm">
          {idiomaOpts.map(op => <option key={op} value={op}>{op === 'todos' ? 'Idioma (todos)' : op}</option>)}
        </select>
        <select value={filterCaminoSol} onChange={(e) => setFilterCaminoSol(e.target.value)} className="border rounded-lg px-3 py-1 text-sm">
          {caminoSolOpts.map(op => <option key={op} value={op}>{op === 'todos' ? 'Camino Sol (todos)' : op}</option>)}
        </select>
        <select value={filterCaminoLuna} onChange={(e) => setFilterCaminoLuna(e.target.value)} className="border rounded-lg px-3 py-1 text-sm">
          {caminoLunaOpts.map(op => <option key={op} value={op}>{op === 'todos' ? 'Camino Luna (todos)' : op}</option>)}
        </select>
      </div>

    {/* Barra de acciones en lote */}
    {PROMOCION_HABILITADA && selectedIds.length > 0 && (
      <div className="px-4 py-2 bg-indigo-50 border-b flex flex-wrap items-center gap-2 text-sm no-print">
        <span className="font-medium">{selectedIds.length} seleccionado(s)</span>
        {selectedIds.length < filtered.length && (
          <button onClick={selectAllFiltered} className="underline text-indigo-700">Seleccionar los {filtered.length} filtrados</button>
        )}
        <button onClick={() => handleSetEstado(selectedIds, 'APROBADO')} className="px-3 py-1 rounded bg-green-600 text-white flex items-center gap-1"><Check size={16} /> Aprobar</button>
        <button onClick={() => handleSetEstado(selectedIds, 'REPROBADO')} className="px-3 py-1 rounded bg-red-600 text-white flex items-center gap-1"><XCircle size={16} /> Reprobar</button>
        <button onClick={() => handleSetEstado(selectedIds, 'PENDIENTE')} className="px-3 py-1 rounded border bg-white">Marcar pendiente</button>
        <button onClick={() => setSelectedIds([])} className="px-3 py-1 rounded text-gray-600">Limpiar selección</button>
      </div>
    )}

    {/* Tabla (pantalla) */}
    <div className="overflow-x-auto no-print">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-100">
          <tr>
            {PROMOCION_HABILITADA && <th className="px-3 py-3 w-[3%]"><input type="checkbox" checked={allPageSelected} onChange={toggleSelectPage} title="Seleccionar página" /></th>}
            <th className="px-3 py-3 text-left w-[6%]">Grado</th>
            <th className="px-3 py-3 text-left w-[10%]">Documento</th>
            <th className="px-3 py-3 text-left w-[18%]">Nombres y Apellidos</th>
            <th className="px-3 py-3 text-left w-[6%]">Género</th>
            <th className="px-3 py-3 text-left w-[10%]">Fecha nac.</th>
            <th className="px-3 py-3 text-left w-[5%]">Edad</th>
            <th className="px-3 py-3 text-left w-[10%]">EPS</th>
            <th className="px-3 py-3 text-left w-[6%]">Discap.</th>
            <th className="px-3 py-3 text-left w-[6%]">Idioma</th>
            <th className="px-3 py-3 text-left w-[10%]">Grupos</th>
            <th className="px-3 py-3 text-center w-[5%]">Estado</th>
            {PROMOCION_HABILITADA && <th className="px-3 py-3 text-center w-[9%]">Resultado</th>}
            <th className="px-3 py-3 text-center w-[8%]">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {paginated.map((student) => (
            <tr key={student.doc} className={`border-t hover:bg-gray-50 ${selectedIds.includes(student.id) ? 'bg-indigo-50' : ''}`}>
              {PROMOCION_HABILITADA && <td className="px-3 py-2"><input type="checkbox" checked={selectedIds.includes(student.id)} onChange={() => toggleSelect(student.id)} /></td>}
              <td className="px-3 py-2">{student.grado ?? '—'}</td>
              <td className="px-3 py-2">{student.doc}</td>
              <td className="px-3 py-2 whitespace-normal break-words" style={{ maxWidth: '200px' }}>
                {`${student.nombres || ''} ${student.apellidos || ''}`}
              </td>
              <td className="px-3 py-2">{student.genero === 'MASCULINO' ? 'M' : 'F'}</td>
              <td className="px-3 py-2">{formatFecha(student.fechaNacimiento)}</td>
              <td className="px-3 py-2">{calcularEdad(student.fechaNacimiento)}</td>
              <td className="px-3 py-2 truncate max-w-[100px]">{student.eps}</td>
              <td className="px-3 py-2">
                <span className={`px-2 py-0.5 rounded-full text-xs ${student.discapacidad === 'SI' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}>
                  {student.discapacidad === 'SI' ? 'Sí' : 'No'}
                </span>
              </td>
              <td className="px-3 py-2">{student.idioma === 'SI' ? 'Sí' : 'No'}</td>
              <td className="px-3 py-2">
                {esNuevo(student) && (
                  <span className="inline-block bg-emerald-100 text-emerald-700 font-semibold rounded px-2 py-0.5 text-xs mr-1 mb-1"
                    title={`Registrado el ${new Date(student.fechaCreacion).toLocaleDateString('es-CO')} · deja de ser nuevo el ${finNuevo(student.fechaCreacion).toLocaleDateString('es-CO')}`}>
                    {GRUPO_NUEVO_NOMBRE}
                  </span>
                )}
                {student.gruposIds && student.gruposIds.map(gid => {
                  const group = groups.find(g => g.id === gid);
                  return group ? <span key={gid} className="inline-block bg-gray-100 rounded px-2 py-0.5 text-xs mr-1 mb-1">{group.nombre}</span> : null;
                })}
              </td>
              <td className="px-3 py-2 text-center">
                <span className={`inline-block w-3 h-3 rounded-full ${student.activo ? 'bg-green-500' : 'bg-red-500'}`} title={student.activo ? 'Activo' : 'Inactivo'}></span>
              </td>
              {PROMOCION_HABILITADA && (
              <td className="px-3 py-2 text-center">
                <div className="flex flex-col items-center gap-1">
                  <span className={`px-2 py-0.5 rounded-full text-xs ${RESULTADO_BADGE[resultadoDe(student)]?.cls || 'bg-gray-100'}`}>
                    {RESULTADO_BADGE[resultadoDe(student)]?.label || resultadoDe(student)}
                  </span>
                  {student.activo ? (
                    <div className="flex gap-1">
                      <button onClick={() => toggleResultado(student, 'APROBADO')} title="Aprobar" className={`p-0.5 rounded ${resultadoDe(student) === 'APROBADO' ? 'bg-green-600 text-white' : 'text-green-700 hover:bg-green-100'}`}><Check size={16} /></button>
                      <button onClick={() => toggleResultado(student, 'REPROBADO')} title="Reprobar" className={`p-0.5 rounded ${resultadoDe(student) === 'REPROBADO' ? 'bg-red-600 text-white' : 'text-red-700 hover:bg-red-100'}`}><XCircle size={16} /></button>
                    </div>
                  ) : null}
                </div>
              </td>
              )}
              <td className="px-3 py-2 text-center">
                <div className="flex justify-center gap-2">
                  <button onClick={() => handleEdit(student)} className="text-blue-600 hover:text-blue-800"><Edit size={18} /></button>
                  <button onClick={() => handleDeleteClick(student)} className="text-red-600 hover:text-red-800"><Trash2 size={18} /></button>
                </div>
              </td>
            </tr>
          ))}
          {paginated.length === 0 && <tr><td colSpan={PROMOCION_HABILITADA ? 14 : 12} className="text-center py-8 text-gray-500">No hay estudiantes</td></tr>}
        </tbody>
      </table>
    </div>

      {/* Paginación */}
      <div className="p-4 border-t flex justify-between items-center flex-wrap gap-2 no-print">
        <div className="flex items-center gap-2 text-sm">
          <span>Mostrar</span>
          <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }} className="border rounded px-2 py-1">
            <option value={5}>5</option><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option>
          </select>
          <span>por página</span>
        </div>
        <div className="flex gap-2">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p-1)} className="px-3 py-1 border rounded disabled:opacity-50">Anterior</button>
          <span className="px-3 py-1">Pág. {currentPage} de {totalPages || 1}</span>
          <button disabled={currentPage === totalPages || totalPages === 0} onClick={() => setCurrentPage(p => p+1)} className="px-3 py-1 border rounded disabled:opacity-50">Siguiente</button>
        </div>
      </div>

      {/* Tabla exclusiva para exportar/imprimir: toda la lista filtrada, sin paginar */}
      <div className="print-area p-4">
        <h2 className="text-lg font-bold mb-1">Lista de estudiantes</h2>
        <p className="text-xs text-gray-600 mb-3">
          Exportado el {new Date().toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' })}
          {' · '}{filtered.length} estudiante{filtered.length === 1 ? '' : 's'}
        </p>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr>
              <th className="border px-2 py-1 text-left">Grado</th>
              <th className="border px-2 py-1 text-left">Documento</th>
              <th className="border px-2 py-1 text-left">Nombres y Apellidos</th>
              <th className="border px-2 py-1 text-left">Género</th>
              <th className="border px-2 py-1 text-left">Fecha nac.</th>
              <th className="border px-2 py-1 text-left">Edad</th>
              <th className="border px-2 py-1 text-left">EPS</th>
              <th className="border px-2 py-1 text-left">Discap.</th>
              <th className="border px-2 py-1 text-left">Idioma</th>
              <th className="border px-2 py-1 text-left">Grupos</th>
              <th className="border px-2 py-1 text-left">Estado</th>
              {PROMOCION_HABILITADA && <th className="border px-2 py-1 text-left">Resultado</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map(student => (
              <tr key={student.doc}>
                <td className="border px-2 py-1">{student.grado ?? '—'}</td>
                <td className="border px-2 py-1">{student.doc}</td>
                <td className="border px-2 py-1">{`${student.nombres || ''} ${student.apellidos || ''}`}</td>
                <td className="border px-2 py-1">{student.genero === 'MASCULINO' ? 'M' : 'F'}</td>
                <td className="border px-2 py-1">{formatFecha(student.fechaNacimiento)}</td>
                <td className="border px-2 py-1">{calcularEdad(student.fechaNacimiento)}</td>
                <td className="border px-2 py-1">{student.eps}</td>
                <td className="border px-2 py-1">{student.discapacidad === 'SI' ? 'Sí' : 'No'}</td>
                <td className="border px-2 py-1">{student.idioma === 'SI' ? 'Sí' : 'No'}</td>
                <td className="border px-2 py-1">{nombreGrupos(student)}</td>
                <td className="border px-2 py-1">{student.activo ? 'Activo' : 'Inactivo'}</td>
                {PROMOCION_HABILITADA && <td className="border px-2 py-1">{RESULTADO_BADGE[resultadoDe(student)]?.label || resultadoDe(student)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <StudentModal isOpen={modalOpen} onClose={() => { setModalOpen(false); setEditingStudent(null); }} onSave={handleSave} initialData={editingStudent} groups={groups} />
      {PROMOCION_HABILITADA && <PromocionModal isOpen={promocionOpen} onClose={() => setPromocionOpen(false)} students={students} onConfirm={onPromote} onUndo={onUndoPromotion} />}
      <GroupManager isOpen={groupManagerOpen} onClose={() => setGroupManagerOpen(false)} groups={groups} onAddGroup={onAddGroup} onUpdateGroup={onUpdateGroup} onDeleteGroup={onDeleteGroup} />
      <DeleteMotivoModal isOpen={deleteModalOpen} onClose={() => { setDeleteModalOpen(false); setStudentToDelete(null); }} onConfirm={handleConfirmDelete} studentName={studentToDelete ? `${studentToDelete.apellidos} ${studentToDelete.nombres}` : ''} />
    </div>
  );
};

export default StudentTable;
