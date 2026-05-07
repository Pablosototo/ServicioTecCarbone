import React, { useState, useEffect, useRef } from "react";
import {
  Camera,
  Check,
  Printer,
  X,
  Save,
  Video,
  FileImage,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import Papa from "papaparse";

type Brand = "Carbone" | "Hoteche" | "Yato" | "Yilmaz" | "Otro";
type ServiceType = "Garantía" | "Reparación";

function normalizarMarca(valor: string): Brand {
  const marca = (valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();

  if (marca === "CARBONE") return "Carbone";
  if (marca === "HOTECHE") return "Hoteche";
  if (marca === "YATO") return "Yato";
  if (marca === "YILMAZ") return "Yilmaz";
  return "Otro";
}

interface TicketFormProps {
  onSubmit: (ticket: any) => void;
  onClose: () => void;
  modo?: "crear" | "gestionar";
  ticket?: any;
}

const TicketForm: React.FC<TicketFormProps> = ({
  onSubmit,
  onClose,
  modo = "crear",
  ticket,
}) => {
  const [isFinished, setIsFinished] = useState(false);
  const [ticketData, setTicketData] = useState<any>(null);
  const [photoEquipo, setPhotoEquipo] = useState<File | null>(null);
  const [photoFactura, setPhotoFactura] = useState<File | null>(null);
  const [photoSerial, setPhotoSerial] = useState<File | null>(null);
  const [videoFalla, setVideoFalla] = useState<File | null>(null);
  const inputEquipoRef = useRef<HTMLInputElement | null>(null);
  const inputFacturaRef = useRef<HTMLInputElement | null>(null);
  const inputSerialRef = useRef<HTMLInputElement | null>(null);
  const inputVideoRef = useRef<HTMLInputElement | null>(null);
  const [productos, setProductos] = useState<any[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [sugerencias, setSugerencias] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    serviceType: "Garantía" as ServiceType,
    clientName: "",
    clientEmail: "",
    clientPhone: "",
    clientType: "CARBONE",
    invDate: "",
    invNumber: "",
    invStore: "CARBONE",
    brand: "" as Brand,
    productCode: "",
    serial: "",
    productDescription: "",
    problemDescription: "",
  });

  const servicioNormalizado = (formData.serviceType || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();

  const esGarantia = servicioNormalizado === "GARANTIA";

  useEffect(() => {
    // Leemos el archivo desde la carpeta public
    Papa.parse("/productos.csv", {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        // Guardamos los 12,000 artículos en nuestra bandeja
        setProductos(results.data);
        console.log("Inventario cargado con éxito");
      },
    });
  }, []);

  const manejarCargaFoto = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<File | null>>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setter(file);
  };

  useEffect(() => {
    if (modo === "gestionar" && ticket) {
      setTicketData(ticket);

      setFormData((prev) => ({
        ...prev,

        serviceType: ticket.tipo_servicio || "Garantía",

        clientName: ticket.cliente || "",
        clientEmail: ticket.cliente_email || "",
        clientPhone: ticket.telefono || "",

        invStore: ticket.factura_tienda || "Carbone",
        invNumber: ticket.factura_numero || "",
        invDate: ticket.created_at || "",

        brand: ticket.brand || "",
        productCode: ticket.product_code || "",
        serial: ticket.serial_number || "",

        productDescription: ticket.producto_descripcion || "",
        problemDescription: ticket.falla || "",
      }));
    }
  }, [modo, ticket]);

  const manejarBusquedaCodigo = (valor: string) => {
    const valorUpper = valor.toUpperCase();

    const exacto = productos.find(
      (p) => (p.codigo || "").toString().toUpperCase() === valorUpper,
    );

    if (exacto) {
      setFormData((prev) => ({
        ...prev,
        productCode: valorUpper,
        productDescription: exacto.descripcion || "",
        brand: normalizarMarca(exacto.marca || ""),
      }));
      setSugerencias([]);
      return;
    }

    setFormData((prev) => ({
      ...prev,
      productCode: valorUpper,
      productDescription: "",
      brand: "" as Brand,
    }));

    if (valorUpper.length > 1) {
      const filtrados = productos
        .filter((p) =>
          (p.codigo || "").toString().toUpperCase().includes(valorUpper),
        )
        .slice(0, 6);

      setSugerencias(filtrados);
    } else {
      setSugerencias([]);
    }
  };

  useEffect(() => {
    if (
      formData.clientType === "CARBONE" ||
      formData.clientType === "INTERNO"
    ) {
      setFormData((prev) => ({ ...prev, invStore: "CARBONE" }));
    } else if (formData.clientType === "MAYOREO") {
      setFormData((prev) => ({ ...prev, invStore: "" }));
    }
  }, [formData.clientType]);

  const isStoreInvalid =
    formData.clientType === "MAYOREO" &&
    (formData.invStore.trim() === "" ||
      formData.invStore.toLowerCase() === "carbone");

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, "");
    if (val.startsWith("506")) val = val.slice(3);
    let formatted = "";
    if (val.length > 0) {
      const part1 = val.slice(0, 4);
      const part2 = val.slice(4, 8);
      formatted = `(+506) ${part1}${part2.length > 0 ? " - " + part2 : ""}`;
    }
    setFormData({ ...formData, clientPhone: formatted });
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;

    // 🔹 NO convertir serviceType
    if (name === "serviceType") {
      setFormData({ ...formData, [name]: value });
    } else {
      setFormData({ ...formData, [name]: value.toUpperCase() });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStoreInvalid) return;

    const form = new FormData();
    form.append("serviceType", formData.serviceType);
    form.append("clientName", formData.clientName);
    form.append("clientEmail", formData.clientEmail);
    form.append("clientPhone", formData.clientPhone);
    form.append("clientType", formData.clientType);
    form.append("invDate", formData.invDate);
    form.append("invNumber", formData.invNumber);
    form.append("invStore", formData.invStore);
    form.append("brand", formData.brand);
    form.append("productCode", formData.productCode);
    form.append("serial", formData.serial || "N/A");
    form.append("productDescription", formData.productDescription);
    form.append("problemDescription", formData.problemDescription);

    if (photoFactura) form.append("fotoFactura", photoFactura);
    if (photoEquipo) form.append("fotoEquipo", photoEquipo);
    if (photoSerial) form.append("fotoSerial", photoSerial);

    const usuarioGuardado = localStorage.getItem("usuario");
    if (usuarioGuardado) {
      const parsedUser = JSON.parse(usuarioGuardado);
      form.append(
        "usuario_editor",
        parsedUser.nombre_completo || parsedUser.usuario || "SISTEMA",
      );
    }

    form.append(
      "estado_actual",
      ticket?.estado_actual || ticket?.estado || "RECIBIDO",
    );
    form.append(
      "usuario_asignado_actual",
      ticket?.usuario_asignado || "ASISTENTE",
    );

    try {
      let response: Response;

      if (modo === "gestionar" && ticket?.id) {
        response = await fetch(`http://localhost:3001/ticket/${ticket.id}`, {
          method: "PUT",
          body: form,
        });
      } else {
        response = await fetch("http://localhost:3001/registrar", {
          method: "POST",
          body: form,
        });
      }

      const resultado = await response.json();

      if (resultado.ok) {
        const ticketConIdReal = {
          id: modo === "gestionar" ? ticket.id : resultado.id,
          createdAt:
            ticket?.created_at ||
            new Date().toLocaleDateString("es-CR", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
            }),
          status:
            modo === "gestionar"
              ? ticket?.estado_actual || ticket?.estado || "RECIBIDO"
              : "Recepción",
          product: {
            code: formData.productCode,
            serial: formData.serial || "N/A",
            brand: formData.brand,
            serviceType: formData.serviceType,
            description: formData.productDescription,
          },
          client: {
            name: formData.clientName,
            phone: formData.clientPhone,
            type: formData.clientType,
            email: formData.clientEmail,
          },
          invoice: {
            number: formData.invNumber,
            date: formData.invDate,
            store: formData.invStore,
            photo: resultado.fotoFacturaUrl
              ? `http://localhost:3001/${resultado.fotoFacturaUrl}`
              : ticket?.foto_factura_url
                ? `http://localhost:3001/${ticket.foto_factura_url}`
                : null,
          },
          repairDetails: {
            problemDescription: formData.problemDescription,
            photo: resultado.fotoEquipoUrl
              ? `http://localhost:3001/${resultado.fotoEquipoUrl}`
              : ticket?.foto_equipo_url
                ? `http://localhost:3001/${ticket.foto_equipo_url}`
                : null,
            photoSerial: resultado.fotoSerialUrl
              ? `http://localhost:3001/${resultado.fotoSerialUrl}`
              : ticket?.foto_serial_url
                ? `http://localhost:3001/${ticket.foto_serial_url}`
                : null,
            videoFalla: null,
          },
          tipo_servicio: formData.serviceType,
          cliente: formData.clientName,
          telefono: formData.clientPhone,
          cliente_email: formData.clientEmail,
          factura_numero: formData.invNumber,
          factura_tienda: formData.invStore,
          brand: formData.brand,
          product_code: formData.productCode,
          serial_number: formData.serial || "N/A",
          producto_descripcion: formData.productDescription,
          falla: formData.problemDescription,
          foto_factura_url:
            resultado.fotoFacturaUrl || ticket?.foto_factura_url || null,
          foto_equipo_url:
            resultado.fotoEquipoUrl || ticket?.foto_equipo_url || null,
          foto_serial_url:
            resultado.fotoSerialUrl || ticket?.foto_serial_url || null,
          estado: ticket?.estado || "RECIBIDO",
          estado_actual: ticket?.estado_actual || ticket?.estado || "RECIBIDO",
          usuario_asignado: ticket?.usuario_asignado || "ASISTENTE",
        };

        setTicketData(ticketConIdReal);
        onSubmit(ticketConIdReal);

        if (modo === "crear") {
          setIsFinished(true);
        } else {
          onClose();
        }
      } else {
        alert("Error al guardar: " + resultado.error);
      }
    } catch (error) {
      console.error("Error:", error);
      alert("No se pudo conectar con el servidor.");
    }
  };

  // Esta función limpia todo para un nuevo registro
  const handleReset = () => {
    setFormData({
      serviceType: "Garantía",
      clientName: "",
      clientEmail: "",
      clientPhone: "",
      clientType: "CARBONE",
      invDate: "",
      invNumber: "",
      invStore: "CARBONE",
      brand: "" as Brand,
      productCode: "",
      serial: "",
      productDescription: "",
      problemDescription: "",
    });

    setPhotoEquipo(null);
    setPhotoFactura(null);
    setPhotoSerial(null);
    setVideoFalla(null);

    setBusqueda("");
    setSugerencias([]);
    setIsFinished(false);
    setTicketData(null);

    if (inputEquipoRef.current) inputEquipoRef.current.value = "";
    if (inputFacturaRef.current) inputFacturaRef.current.value = "";
    if (inputSerialRef.current) inputSerialRef.current.value = "";
    if (inputVideoRef.current) inputVideoRef.current.value = "";
  };

  if (isFinished && ticketData) {
    return (
      <div className="bg-white flex flex-col w-full overflow-visible shadow-none">
        <div className="no-print p-4 md:p-3 text-center space-y-6 bg-slate-50 border-b">
          <div className="w-16 h-16 bg-green-500 text-white rounded-full flex items-center justify-center mx-auto shadow-lg">
            <Check size={40} strokeWidth={3} color="white" />
          </div>
          <h2 className="text-2xl font-black uppercase text-slate-800">
            Orden {ticketData.id} Registrada
          </h2>
          <div className="flex justify-center gap-2">
            <button
              onClick={() => {
                setTimeout(() => {
                  window.print();
                }, 800);
              }}
              className="flex items-center gap-2 bg-[#008CA8] text-white px-6 py-1 rounded-xl font-bold shadow-md hover:bg-[#007a93]"
            >
              <Printer size={20} /> IMPRIMIR RECIBOS
            </button>
            <button
              onClick={handleReset} // <--- Ahora usa la función que limpia todo
              className="bg-slate-800 text-white px-6 py-1 rounded-xl font-bold"
            >
              CERRAR
            </button>
          </div>
        </div>

        {/* FORMATO DE IMPRESIÓN */}

        <div className="print-page hidden print:block print:w-full print:h-auto print:p-0 bg-white text-black font-sans border-0 shadow-none ring-0 outline-none overflow-visible">
          {/* COPIA CLIENTE */}

          <div className="print-section p-4 md:p-3 relative mb-6 border-none shadow-none ring-0 print:mb-0 print:px-2 print:py-0 print:w-[88%] mx-auto">
            {/* FILA 1: LOGO + NOMBRE / QR */}
            <div className="flex justify-between items-start pb-3">
              <div className="flex items-center gap-3">
                <img
                  src="/logo-carbone.png"
                  className="w-14 h-14 object-contain"
                />

                <div>
                  <h1 className="text-3xl font-black text-[#008CA8] tracking-tighter leading-none">
                    CARBONE CR
                  </h1>

                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
                    Servicio Técnico Especializado
                  </p>
                </div>
              </div>

              <QRCodeSVG value={ticketData.id} size={68} />
            </div>

            {/* FILA 2: ORIGINAL / NUMERO / FECHA */}
            <div className="grid grid-cols-3 items-end mt-2 mb-4">
              <div className="flex justify-start">
                <p className="text-[10px] font-black bg-slate-100 px-2 py-1 rounded">
                  ORIGINAL: CLIENTE
                </p>
              </div>

              <div className="flex justify-center">
                <p className="text-3xl font-black tracking-wide">
                  {ticketData.id}
                </p>
              </div>

              <div className="flex justify-end">
                <p className="text-sm font-bold text-slate-500">
                  {new Date(ticketData.createdAt)
                    .toLocaleString("es-CR", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })
                    .replace(",", "")}
                </p>
              </div>
            </div>

            <div className="border-b-4 border-slate-900 mb-5"></div>

            {/* FILA 3: CLIENTE / EQUIPO / FALLA */}
            <div className="grid grid-cols-3 my-4 divide-x divide-slate-300 border-b border-slate-200 pb-4">
              {/* CLIENTE */}
              <div className="px-3 min-h-23.75">
                <h3 className="text-[#008CA8] font-black uppercase text-xs border-b border-slate-100 pb-1 mb-2">
                  Cliente
                </h3>

                <p className="text-lg font-black uppercase leading-tight mb-1">
                  {ticketData.client.name}
                </p>

                <p className="text-sm leading-tight">
                  <strong>Tel:</strong> {ticketData.client.phone}
                </p>

                <p className="text-sm leading-tight">
                  <strong>Tienda:</strong> {ticketData.invoice.store}
                </p>

                <p className="text-sm leading-tight">
                  <strong>Factura:</strong> {ticketData.invoice.number} (
                  {ticketData.invoice.date})
                </p>
              </div>

              {/* EQUIPO */}
              <div className="px-3 min-h-23.75">
                <h3 className="text-[#008CA8] font-black uppercase text-xs border-b border-slate-100 pb-1 mb-2">
                  Equipo
                </h3>

                <p className="text-lg font-black uppercase leading-tight mb-1">
                  {ticketData.product.brand} - {ticketData.product.code}
                </p>

                <p className="text-sm text-red-600 font-black italic underline leading-tight">
                  SERVICIO: {ticketData.product.serviceType}
                </p>

                <p className="text-sm leading-tight mt-1">
                  <strong>S/N:</strong> {ticketData.product.serial || "N/A"}
                </p>
              </div>

              {/* FALLA */}
              <div className="px-3 min-h-23.75 overflow-hidden">
                <h3 className="text-[#008CA8] font-black uppercase text-xs border-b border-slate-100 pb-1 mb-2">
                  Falla
                </h3>

                <p className="text-sm italic leading-tight">
                  "{ticketData.repairDetails.problemDescription}"
                </p>
              </div>
            </div>

            {/* FILA 4: POLITICAS / FOTO */}
            <div className="grid grid-cols-4 gap-4 items-end border-b border-slate-100 pb-4">
              <div className="col-span-3">
                <h4 className="text-[10px] font-black uppercase mb-2 underline">
                  Política de Garantías y Procedimientos
                </h4>

                <p className="text-[8px] leading-relaxed text-slate-500 text-justify">
                  DISTRIBUIDORA CARBONE CR SA. emite esta garantía para
                  productos adquiridos en HOTECHE y CARBONE. El consumidor
                  deberá presentar la factura original. La garantía es de 30
                  días a partir de la entrega. No aplica por uso inadecuado,
                  golpes, o desgaste normal. El tiempo de reparación estimado es
                  de 5 días naturales. El cliente tiene 45 días calendario para
                  retirar el equipo tras la notificación; de lo contrario, la
                  empresa dispondrá del bien. Devoluciones de dinero solo los
                  días viernes hábiles.
                </p>
              </div>

              <div className="flex justify-center">
                <div className="w-24 h-24 border-2 border-dashed border-slate-200 rounded-2xl flex items-center justify-center bg-slate-50 overflow-hidden">
                  {ticketData?.repairDetails?.photo ? (
                    <img
                      src={ticketData.repairDetails.photo}
                      alt="Foto del equipo"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Camera size={28} className="text-slate-300" />
                  )}
                </div>
              </div>
            </div>

            {/* FILA 5: FIRMA */}
            <div className="flex justify-center mt-10 mb-6">
              <div className="text-center w-64 pt-20">
                <div className="border-t-2 border-black w-full"></div>

                <p className="text-xs font-black uppercase italic mt-2">
                  Recibido Carbone
                </p>
              </div>
            </div>
          </div>

          <div className="my-6 border-t-2 border-dashed border-slate-300"></div>

          {/* COPIA TALLER (CONTROL TALLER) */}

          <div className="print-section p-3 flex flex-col justify-between mt-3 print:mt-2 print:px-2 print:py-0 print:w-[88%] mx-auto">
            <div className="flex justify-between items-start border-b border-slate-200 pb-2">
              <div>
                <h2 className="text-2xl font-black uppercase italic">
                  Control Taller
                </h2>
                <p className="text-sm font-bold text-slate-500">
                  {new Date(ticketData.createdAt)
                    .toLocaleString("es-CR", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })
                    .replace(",", "")}
                </p>
              </div>

              <p className="text-2xl font-black">{ticketData.id}</p>
            </div>

            <div className="grid grid-cols-3 my-3 divide-x divide-slate-300">
              {/* CLIENTE */}
              <div className="bg-white px-3 min-h-23.75">
                <p className="text-[9px] font-black uppercase text-slate-400 mb-1">
                  Cliente
                </p>

                <p className="text-sm font-black uppercase leading-tight">
                  {ticketData.client.name}
                </p>

                <p className="text-xs font-bold text-red-600 underline uppercase leading-tight">
                  {ticketData.product.serviceType}
                </p>

                <p className="text-xs font-bold leading-tight">
                  {ticketData.client.phone}
                </p>
              </div>

              {/* EQUIPO */}
              <div className="px-3 min-h-23.75">
                <p className="text-[9px] font-black uppercase text-slate-400 mb-1">
                  Equipo
                </p>

                <p className="text-sm font-black uppercase leading-tight">
                  {ticketData.product.brand} -{" "}
                  {ticketData.product.code || "N/A"}
                </p>

                <p className="text-[11px] text-slate-600 italic leading-tight">
                  {formData.productDescription || "Sin descripción"}
                </p>

                <p className="text-[11px] font-bold leading-tight mt-1">
                  S/N: {ticketData.product.serial || "N/A"}
                </p>
              </div>

              {/* FALLA */}
              <div className="bg-white p-2 min-h-23.75 overflow-hidden">
                <p className="text-[9px] font-black uppercase text-slate-400 mb-1">
                  Falla reportada
                </p>

                <p className="text-xs italic leading-tight">
                  {ticketData.repairDetails.problemDescription}
                </p>
              </div>
            </div>

            <div className="flex justify-center mt-6 mb-4">
              <div className="text-center w-56 pt-12">
                <div className="border-t border-black w-full"></div>

                <p className="text-[10px] font-black uppercase italic mt-1">
                  Firma Cliente (Copia Taller)
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl shadow-none flex flex-col h-[90vh] md:h-auto max-h-[95vh] w-full overflow-hidden border border-slate-200 no-print">
      <div className="bg-slate-900 p-3 text-white flex justify-between items-center shadow-xl">
        <h2 className="font-black uppercase text-2xl tracking-tighter italic">
          Nuevo Ingreso de Equipo
        </h2>

        <button
          onClick={onClose}
          className="p-2 hover:bg-slate-800 rounded-full transition-colors"
        >
          <X size={24} />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-4 md:p-3 bg-slate-50/50"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm md:col-span-2">
            <h3 className="text-[#008CA8] text-xs font-black uppercase border-b pb-1 mb-2">
              1. Tipo de Servicio y Datos Cliente
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-black text-red-600 uppercase">
                  Servicio
                </label>

                <select
                  name="serviceType"
                  value={formData.serviceType}
                  onChange={handleChange}
                  className="w-full p-3 bg-red-50 border-red-100 rounded-xl font-black text-sm text-red-700 uppercase"
                >
                  <option value="Garantía">Garantía</option>

                  <option value="Reparación">Reparación</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="text-[10px] font-black text-slate-400 uppercase italic">
                  Nombre Completo
                </label>

                <input
                  required
                  name="clientName"
                  value={formData.clientName}
                  onChange={handleChange}
                  className="w-full p-3 border border-slate-200 rounded-xl font-bold text-sm uppercase"
                />
              </div>

              <select
                name="clientType"
                value={formData.clientType}
                onChange={handleChange}
                className="w-full p-1 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm uppercase"
              >
                <option value="CARBONE">Carbone</option>
                <option value="MAYOREO">Mayoreo</option>
                <option value="INTERNO">Interno</option>
              </select>

              <input
                required
                name="clientPhone"
                value={formData.clientPhone}
                onChange={handlePhoneChange}
                placeholder="Teléfono (+506)"
                className="w-full p-1 border border-slate-200 rounded-xl font-bold text-sm"
              />

              <input
                required
                type="email"
                name="clientEmail"
                value={formData.clientEmail}
                placeholder="Email"
                onChange={handleChange}
                className="w-full p-3 border border-slate-200 rounded-xl font-bold text-sm uppercase"
              />
            </div>
          </div>

          <div className="bg-white p-1 rounded-2xl border border-slate-100 shadow-sm space-y-4 min-h-97.5">
            <h3 className="text-[#008CA8] text-xs font-black uppercase border-b pb-1 mb-2 italic">
              2. Comprobante de Compra
            </h3>

            <input
              required={esGarantia}
              name="invStore"
              value={formData.invStore}
              onChange={handleChange}
              placeholder="Tienda"
              className={`w-full p-3 border rounded-xl font-black text-sm ${isStoreInvalid ? "border-red-500 bg-red-50" : "border-slate-200"}`}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                required={esGarantia}
                name="invNumber"
                value={formData.invNumber}
                placeholder="Nº Factura"
                onChange={handleChange}
                className="w-full p-3 border border-slate-200 rounded-xl font-bold text-sm"
              />

              <input
                type="date"
                required={esGarantia}
                name="invDate"
                value={
                  formData.invDate
                    ? new Date(formData.invDate).toISOString().split("T")[0]
                    : ""
                }
                onChange={handleChange}
                className="w-full p-3 border border-slate-200 rounded-xl font-bold text-xs"
              />
            </div>

            <div className="space-y-2">
              <input
                ref={inputFacturaRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => manejarCargaFoto(e, setPhotoFactura)}
              />

              <button
                type="button"
                onClick={() => inputFacturaRef.current?.click()}
                className={`w-full p-3 rounded-xl border-2 border-dashed flex items-center justify-center gap-2 ${
                  photoFactura ||
                  (modo === "gestionar" && ticket?.foto_factura_url)
                    ? "border-green-500 text-green-600 bg-green-50"
                    : "border-slate-300 text-slate-400"
                }`}
              >
                <FileImage size={20} />
                <span className="text-[10px] font-black uppercase italic">
                  {photoFactura ? "Foto Factura Cargada" : "Foto Factura"}
                </span>
              </button>

              {(photoFactura ||
                (modo === "gestionar" && ticket?.foto_factura_url)) && (
                <div className="text-[10px] font-black uppercase text-green-600">
                  Factura cargada
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm space-y-4 min-h-97.5">
            <h3 className="text-[#008CA8] text-xs font-black uppercase border-b pb-1 mb-2 italic">
              3. Identificación Equipo
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="w-full p-3 border border-slate-200 rounded-xl font-bold text-sm bg-slate-100">
                {formData.brand || "Escriba un código"}
              </div>

              <div className="relative w-full">
                <input
                  required
                  name="productCode"
                  placeholder="Código"
                  autoComplete="off"
                  value={formData.productCode}
                  onChange={(e) => manejarBusquedaCodigo(e.target.value)}
                  className="w-full p-3 border border-slate-200 rounded-xl font-bold text-sm focus:outline-none focus:ring-1 focus:ring-[#008CA8] uppercase"
                />

                {/* Lista de sugerencias que flota sobre el formulario */}

                {sugerencias.length > 0 && (
                  <div className="absolute z-100 w-full bg-white border border-slate-200 rounded-xl shadow-none mt-1 max-h-48 overflow-y-auto">
                    {sugerencias.map((prod, index) => (
                      <div
                        key={index}
                        className="px-4 py-3 text-[11px] hover:bg-cyan-50 cursor-pointer border-b border-slate-50 last:border-none flex flex-col"
                        onClick={() => {
                          setFormData({
                            ...formData,

                            productCode: prod.codigo,

                            productDescription: prod.descripcion,

                            brand: normalizarMarca(prod.marca || ""),
                          });

                          setSugerencias([]);
                        }}
                      >
                        <span className="font-black text-[#008CA8]">
                          {prod.codigo}
                        </span>

                        <span className="text-slate-600 truncate">
                          {prod.descripcion}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="col-span-full bg-slate-50 p-2 rounded-xl border border-slate-200 my-1">
                <p className="text-[10px] font-black text-[#008CA8] uppercase tracking-tighter">
                  Descripción del Producto
                </p>

                <p className="text-xs font-bold text-slate-600 italic leading-tight">
                  {formData.productDescription || "Esperando código..."}
                </p>
              </div>

              <input
                name="serial"
                placeholder="Serial (S/N)"
                value={formData.serial}
                onChange={handleChange}
                className="w-full p-3 border border-slate-200 rounded-xl font-bold text-sm"
              />

              <div className="space-y-2">
                <input
                  ref={inputSerialRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => manejarCargaFoto(e, setPhotoSerial)}
                />

                <button
                  type="button"
                  onClick={() => inputSerialRef.current?.click()}
                  className={`w-full p-3 rounded-xl border-2 border-dashed flex items-center justify-center ${
                    photoSerial ||
                    (modo === "gestionar" && ticket?.foto_serial_url)
                      ? "border-green-500 text-green-600 bg-green-50"
                      : "border-slate-300 text-slate-400"
                  }`}
                >
                  <Camera size={20} />
                </button>

                {(photoSerial ||
                  (modo === "gestionar" && ticket?.foto_serial_url)) && (
                  <div className="text-[10px] font-black uppercase text-green-600">
                    Serial cargado
                  </div>
                )}
              </div>
            </div>

            {formData.brand === "YATO" && (
              <div className="space-y-2">
                <div className="p-3 bg-red-50 text-red-600 rounded-xl flex items-center gap-2 border border-red-100">
                  <Video size={18} />
                  <span className="text-[10px] font-black uppercase">
                    Video de falla obligatorio para YATO
                  </span>
                </div>

                <input
                  ref={inputVideoRef}
                  type="file"
                  accept="video/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setVideoFalla(file);
                  }}
                />

                <button
                  type="button"
                  onClick={() => inputVideoRef.current?.click()}
                  className={`w-full p-3 rounded-xl border-2 border-dashed flex items-center justify-center gap-2 ${
                    videoFalla
                      ? "border-green-500 text-green-600 bg-green-50"
                      : "border-slate-300 text-slate-400"
                  }`}
                >
                  <Video size={18} />
                  <span className="text-[10px] font-black uppercase">
                    {videoFalla ? "Video cargado" : "Cargar video"}
                  </span>
                </button>

                {videoFalla && (
                  <div className="text-[10px] font-black uppercase text-green-600 truncate">
                    Video cargado
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm md:col-span-2">
            <h3 className="text-[#008CA8] text-xs font-black uppercase border-b pb-1 mb-2 italic">
              4. Diagnóstico Inicial
            </h3>

            <div className="grid grid-cols-[1.6fr_110px_220px] gap-3 items-stretch">
              <textarea
                required
                name="problemDescription"
                rows={2}
                value={formData.problemDescription}
                onChange={handleChange}
                className="w-full h-23 p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm italic uppercase resize-none"
                placeholder="¿Qué falla reporta el cliente?"
              />

              <div className="space-y-1">
                <input
                  ref={inputEquipoRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => manejarCargaFoto(e, setPhotoEquipo)}
                />

                <button
                  type="button"
                  onClick={() => inputEquipoRef.current?.click()}
                  className={`w-full h-23 rounded-xl border-2 border-dashed flex flex-col items-center justify-center transition-all ${
                    photoEquipo ||
                    (modo === "gestionar" && ticket?.foto_equipo_url)
                      ? "border-green-500 text-green-600 bg-green-50"
                      : "border-slate-300 text-slate-400"
                  }`}
                >
                  <Camera size={22} />
                  <span className="text-[8px] font-black uppercase mt-1">
                    Foto
                  </span>
                </button>

                {photoEquipo && (
                  <div className="text-[10px] font-black uppercase text-green-600">
                    ...
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isStoreInvalid}
                className={`h-23 rounded-2xl font-black uppercase tracking-[0.18em] flex items-center justify-center gap-3 shadow-xl transition-all ${
                  isStoreInvalid
                    ? "bg-slate-300"
                    : "bg-[#008CA8] text-white hover:bg-[#007a93]"
                }`}
              >
                <Save size={22} />
                Registrar
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
export default TicketForm;
