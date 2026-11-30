
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
// CONEXIÓN CON EL BACKEND
const API = "http://localhost:3000/api";

let token = sessionStorage.getItem("sena-token");

async function api(ruta, opciones = {}) {
    const respuesta = await fetch(`${API}${ruta}`, {
        ...opciones,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...opciones.headers
        }
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
        throw new Error(datos.error || "Ocurrió un error al conectar con el servidor.");
    }

    return datos;
}
const mem={};
const ld=(k,d,ss)=>{try{const v=(ss?sessionStorage:localStorage).getItem(k);if(v)return JSON.parse(v)}catch(x){}return mem[k]!==undefined?mem[k]:d};
const sv=(k,v,ss)=>{mem[k]=v;try{(ss?sessionStorage:localStorage).setItem(k,JSON.stringify(v))}catch(x){}};
let G=ld("sena-g",[]),A=ld("sena-a",[]),M=ld("sena-m",[]),ses=ld("sena-s",null,1),ed=null,del=null,busy=0;
const TZ="America/Bogota",O={timeZone:TZ};
const F1=t=>new Date(t).toLocaleDateString("es-CO",{...O,day:"2-digit",month:"2-digit",year:"numeric"});
const H1=t=>new Date(t).toLocaleTimeString("es-CO",{...O,hour:"numeric",minute:"2-digit",hour12:true});
const K1=t=>new Date(t).toLocaleDateString("sv-SE",O);
const e=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const hs=async s=>{try{const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}catch(x){return btoa(unescape(encodeURIComponent(s)))}};
function toast(t){const x=$("#toast");x.textContent=t;x.style.display="block";clearTimeout(toast.t);toast.t=setTimeout(()=>x.style.display="none",3000)}
const F=(id,l,t="text",x="")=>`<div><label for="${id}">${l}</label><input id="${id}" type="${t}" ${x}><small class="er" id="e-${id}"></small></div>`;
const setE=(id,m)=>{$("#e-"+id).textContent=m;$("#"+id).classList.toggle("bad",!!m);return!m};
const bn=(c,t)=>`<div class="ban ${c}">${t}</div>`;
// Tema
function setTema(t){document.documentElement.setAttribute("data-theme",t);sv("sena-tema",t);$$("[data-t]").forEach(b=>{b.classList.toggle("on",b.dataset.t===t);b.setAttribute("aria-pressed",b.dataset.t===t)})}
const t0=ld("sena-tema",null);setTema(t0==="light"||t0==="dark"?t0:(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"));
$$("[data-t]").forEach(b=>b.onclick=()=>setTema(b.dataset.t));
// Reloj (hora de Colombia)
function tick(){const d=new Date();$("#hr").textContent=d.toLocaleTimeString("es-CO",{...O,hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:true});$("#fe").textContent=d.toLocaleDateString("es-CO",{...O,weekday:"long",day:"numeric",month:"long",year:"numeric"})}
tick();setInterval(tick,1000);
// Autenticación
function authUI(tab){
$("#acard").innerHTML=`<div class="alg"><img id="alogo" alt="Logo SENA"><div>Control de Acceso<small>SENA · Centro de Formación</small></div></div><div class="tabs"><button data-tab="l" class="${tab==="l"?"on":""}">Iniciar sesión</button><button data-tab="r" class="${tab==="r"?"on":""}">Crear cuenta</button></div>`+(tab==="l"
?`<div class="f">${F("le","Correo electrónico","text","autocomplete=username")}${F("lp","Contraseña","password","class=pw autocomplete=current-password")}<label class="chk"><input type="checkbox" id="sp">Mostrar contraseña</label><div id="lerr" class="ban w" hidden></div><button class="btn p" id="bLog">Ingresar</button></div>`
:`<div class="f">${F("rn","Nombre completo","text","autocomplete=name")}${F("re","Correo electrónico","text")}${F("rp","Contraseña","password","class=pw")}<small style="color:var(--mu)">Mínimo 8 caracteres, con una mayúscula, un número y un carácter especial.</small>${F("rc","Confirmar contraseña","password","class=pw")}<label class="chk"><input type="checkbox" id="sp">Mostrar contraseña</label><button class="btn p" id="bReg">Crear cuenta</button></div>`);
$("#alogo").src=$("#slogo").src;
$("#sp").onchange=x=>$$("#acard .pw").forEach(i=>i.type=x.target.checked?"text":"password");
if(tab==="l")$("#bLog").onclick=login;else $("#bReg").onclick=registrar}
$("#acard").onclick=x=>{const b=x.target.closest("[data-tab]");if(b)authUI(b.dataset.tab)};
$("#acard").onkeydown=x=>{if(x.key==="Enter"){const b=$("#bLog")||$("#bReg");b&&b.click()}};
async function login() {
    const em = $("#le").value.trim().toLowerCase();
    const p = $("#lp").value;
    const b = $("#lerr");

    let ok = 1;

    ok &= setE("le", em ? "" : "Escriba su correo electrónico.");
    ok &= setE("lp", p ? "" : "Escriba su contraseña.");

    b.hidden = true;

    if (!ok) return;

    $("#bLog").disabled = true;

    try {
        const respuesta = await api("/auth/login", {
            method: "POST",
            body: JSON.stringify({
                email: em,
                password: p
            })
        });

        token = respuesta.token;
        sessionStorage.setItem("sena-token", token);

        ses = {
            id: respuesta.guardia.id,
            e: respuesta.guardia.email,
            n: respuesta.guardia.nombre_completo,
            rol: respuesta.guardia.rol
        };

        sv("sena-s", ses, 1);
        entrar();

    } catch (error) {
        b.textContent = error.message;
        b.hidden = false;

    } finally {
        $("#bLog").disabled = false;
    }
}
async function registrar() {
    const n = $("#rn").value.trim();
    const em = $("#re").value.trim().toLowerCase();
    const p = $("#rp").value;
    const c = $("#rc").value;

    let ok = 1;

    ok &= setE("rn", !n
        ? "Escriba su nombre completo."
        : !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$/.test(n)
            ? "El nombre solo puede tener letras y espacios."
            : "");

    ok &= setE("re", !em
        ? "Escriba su correo electrónico."
        : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)
            ? "Escriba un correo electrónico válido."
            : "");

    ok &= setE("rp", !p
        ? "Escriba una contraseña."
        : p.length < 8
            ? "Debe tener mínimo 8 caracteres."
            : !/[A-Z]/.test(p)
                ? "Debe incluir una letra mayúscula."
                : !/\d/.test(p)
                    ? "Debe incluir un número."
                    : !/[^A-Za-z0-9]/.test(p)
                        ? "Debe incluir un carácter especial."
                        : "");

    ok &= setE("rc", !c
        ? "Confirme su contraseña."
        : c !== p
            ? "Las contraseñas no coinciden."
            : "");

    if (!ok) return;

    $("#bReg").disabled = true;

    try {
        const respuesta = await api("/auth/registro", {
            method: "POST",
            body: JSON.stringify({
                nombre_completo: n,
                email: em,
                password: p
            })
        });

        authUI("l");
        $("#le").value = em;

        toast("Cuenta creada correctamente. Ya puede iniciar sesión.");

    } catch (error) {
        setE("re", error.message);

    } finally {
        $("#bReg").disabled = false;
    }
}
function entrar(){
    $("#auth").hidden=true;
    $("#app").hidden=false;
    $("#gn").textContent=ses.n;
    $("#navGuardias").hidden=ses.rol!=="administrador";
    go("inicio");
    all();
}
function salir() {
    ses = null;
    token = null;

    sessionStorage.removeItem("sena-token");
    sv("sena-s", null, 1);

    $("#app").hidden = true;
    $("#auth").hidden = false;

    authUI("l");
}
$("#bOut").onclick=$("#bOut2").onclick=()=>{salir();toast("Sesión cerrada.")};
// Navegación
function go(s){
    if(!ses)return salir();
    if(s==="guardias" && ses.rol!=="administrador"){
        toast("No tienes permiso para acceder a esta sección.");
        return;
    }
    $$("section").forEach(x=>x.classList.toggle("on",x.id===s));
    $$("#nav button").forEach(b=>b.classList.toggle("on",b.dataset.s===s));
    scrollTo(0,0);
    if(s==="configuracion"){
        $("#cN").textContent=ses.n;
        $("#cE").textContent=ses.e;
    }
    if(s==="guardias"){
        cargarGuardias();
    }
}
$("#nav").onclick=x=>{const b=x.target.closest("button");if(b)go(b.dataset.s)};
// Datos
const ap=d=>A.find(x=>x.d===d),last=d=>{for(let i=M.length-1;i>=0;i--)if(M[i].d===d)return M[i]};
const dentro=d=>{const l=last(d);return!!l&&l.t==="I"};
const nom=m=>{const x=ap(m.d);return x?x.n+" "+x.a:m.nm},jor=m=>(ap(m.d)||m).j;
const pillM=t=>`<span class="pill ${t==="I"?"in":"out"}">${t==="I"?"Ingreso":"Salida"}</span>`;
const emp=(c,t,b)=>`<tr><td colspan="${c}"><div class="emp"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><p>${t}</p>${b||""}</div></td></tr>`;
const rowsM=(l,j)=>l.map(m=>`<tr><td><b>${e(nom(m))}</b></td><td>${m.d}</td>${j?`<td>${e(jor(m))}</td>`:""}<td>${pillM(m.t)}</td><td>${F1(m.ts)}</td><td>${H1(m.ts)}</td><td>${e(m.g)}</td></tr>`).join("");

async function all() {
    try {
        const datos = await api("/dashboard");
        const s = datos.estadisticas;

        const movimientos = (datos.ultimos_movimientos || []).map(m => ({
            d: m.aprendiz_documento,
            t: m.tipo === "ingreso" ? "I" : "S",
            ts: m.registrado_en,
            g: m.guardia_nombre,
            nm: `${m.aprendiz_nombre} ${m.aprendiz_apellido}`,
            j: m.aprendiz_jornada
        }));

        const ic = {
            u: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0114 0"/>',
            i: '<path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
            o: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
            b: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/>'
        };

        $("#kpis").innerHTML = [
            ["", ic.u, s.total_aprendices, "Aprendices registrados"],
            ["", ic.i, s.ingresos_hoy, "Ingresos del día"],
            ["b", ic.o, s.salidas_hoy, "Salidas del día"],
            ["o", ic.b, s.aprendices_dentro, "Permanecen dentro"]
        ].map(k => `<div class="card kpi"><div class="ib ${k[0]}"><svg class="ic" viewBox="0 0 24 24">${k[1]}</svg></div><div><b>${k[2]}</b><span>${k[3]}</span></div></div>`).join("");

        $("#tI").innerHTML = movimientos.length
            ? rowsM(movimientos, false)
            : emp(6, "No hay movimientos registrados todavía", '<button class="btn p" data-go>Ir a Control de acceso</button>');

    } catch (error) {
        console.error("Error al cargar el dashboard:", error);
        toast("No se pudieron cargar las estadísticas.");
    }

    rA();
    rH();
}

$("#tI").onclick=x=>{if(x.target.closest("[data-go]"))go("acceso")};
// Control de acceso

async function buscar(msg){
    const d=$("#doc").value.trim();
    const r=$("#res");

    if(!d)
        return r.innerHTML='<div class="res w"><b>Escriba un número de documento.</b></div>';

    if(!/^\d+$/.test(d))
        return r.innerHTML='<div class="res w"><b>El documento solo debe contener números.</b></div>';

    try{
        const datos=await api("/movimientos/buscar/"+encodeURIComponent(d));
        const x=datos.aprendiz;

        const en=x.estado==="dentro";

        r.innerHTML=`<div class="res">${msg||""}
        <div class="rh">
            <div class="av">${e((x.nombre[0]+x.apellido[0]).toUpperCase())}</div>
            <div>
                <b style="font-size:20px">${e(x.nombre+" "+x.apellido)}</b><br>
                <span class="pill ${en?"in":"out"}">Estado: ${en?"Dentro":"Fuera"}</span>
            </div>
        </div>
        <div class="grid2">
            <div><span>Nombre</span>${e(x.nombre)}</div>
            <div><span>Apellido</span>${e(x.apellido)}</div>
            <div><span>Documento</span>${x.documento}</div>
            <div><span>Jornada</span>${x.jornada}</div>
            <div style="grid-column:1/-1"><span>Programa de formación</span>${e(x.programa_formacion)}</div>
        </div>
        <div class="row2">
            <button class="btn ${en?"b":"p"}" id="bMov" style="${en?"background:#166534;border-color:#166534;":""}">${en?"Registrar salida":"Registrar ingreso"}</button>
            <button class="btn" id="bHist">Ver historial</button>
        </div></div>`;

        $("#bMov").onclick=()=>mover(d);
        $("#bHist").onclick=()=>hist(d);

    }catch(error){
        if(error.message.toLowerCase().includes("no encontrado")){
            r.innerHTML=`<div class="res w"><b style="font-size:18px">Este aprendiz no se encuentra registrado</b><p>El documento <b>${d}</b> no existe en el sistema.</p><button class="btn o" id="bIr">Ir al módulo de Aprendices para registrarlo</button></div>`;
            $("#bIr").onclick=()=>{go("aprendices");abrir(null,d)};
        }else{
            toast(error.message);
        }
    }
}

async function mover(d){
    if(busy)return;

    busy=1;
    const boton=$("#bMov");
    if(boton)boton.disabled=true;

    try{
        const x=ap(d);
        if(!x){
            await cargarAprendices();
            return buscar();
        }

        const respuesta=await api("/movimientos/registrar",{
            method:"POST",
            body:JSON.stringify({
                documento:d
            })
        });

        const tipo=dentro(d)?"S":"I";

        await cargarAprendices();
        await buscar(
            bn(
                tipo==="I"?"g":"b",
                respuesta.mensaje+" Guardia: "+e(ses.n)+"."
            )
        );

        await all();

    }catch(error){
        toast(error.message);
    }finally{
        busy=0;
        if(boton)boton.disabled=false;
    }
}
$("#bBuscar").onclick=()=>buscar();$("#doc").onkeydown=x=>{if(x.key==="Enter")buscar()};

async function hist(d){
    try{
        const datos=await api("/movimientos/historial/"+encodeURIComponent(d));

        const movimientos=(datos.movimientos||[]).map(m=>({
            tipo:m.tipo,
            ts:m.registrado_en,
            guardia:m.guardia_nombre,
            nombre:m.aprendiz_nombre+" "+m.aprendiz_apellido
        })).reverse();

        const r=[];

        movimientos.forEach(m=>{
            if(m.tipo==="ingreso"){
                r.push({i:m,o:null});
            }else if(m.tipo==="salida"){
                const q=r[r.length-1];
                if(q&&!q.o)q.o=m;
            }
        });

        const nombre=movimientos.length
            ? movimientos[0].nombre
            : (ap(d)?ap(d).n+" "+ap(d).a:d);

        $("#hT2").textContent="Historial de "+nombre+" · "+d;

        $("#tHi").innerHTML=r.length
            ?r.reverse().map(q=>`
                <tr>
                    <td>${F1(q.i.ts)}</td>
                    <td>${H1(q.i.ts)}</td>
                    <td>${q.o?H1(q.o.ts)+(K1(q.o.ts)!==K1(q.i.ts)?" ("+F1(q.o.ts)+")":""):"—"}</td>
                    <td>${e(q.i.guardia)}</td>
                    <td>${q.o?e(q.o.guardia):"—"}</td>
                    <td><span class="pill ${q.o?"in":"w"}">${q.o?"Completado":"Ingreso pendiente"}</span></td>
                </tr>
            `).join("")
            :emp(6,"Este aprendiz aún no tiene movimientos registrados.");

        $("#mHist").classList.add("on");

    }catch(error){
        toast(error.message);
    }
}

// Aprendices
// Aprendices
$("#mfb").innerHTML=F("fn","Nombre")+F("fa","Apellido")+F("fd","Documento","text",'inputmode="numeric"')+'<div><label for="fj">Jornada</label><select id="fj"><option>Mañana</option><option>Tarde</option><option>Noche</option></select></div>'+F("fp","Programa de formación");

async function cargarAprendices(){
    try{
        const datos=await api("/aprendices");
        A=(datos.aprendices||[]).map(x=>({
            id:x.id,
            n:x.nombre,
            a:x.apellido,
            d:x.documento,
            j:x.jornada,
            p:x.programa_formacion
        }));
        rA();
    }catch(error){
        console.error(error);
        toast("No se pudieron cargar los aprendices.");
    }
}

function rA(){
    const q=$("#qA").value.toLowerCase().trim(),j=$("#fJa").value;
    const l=A.filter(x=>(!j||x.j===j)&&(x.n+" "+x.a+" "+x.d).toLowerCase().includes(q));

    $("#tA").innerHTML=l.map(x=>`<tr><td><b>${e(x.n+" "+x.a)}</b></td><td>${x.d}</td><td>${x.j}</td><td>${e(x.p)}</td><td style="white-space:nowrap"><button class="btn sm" data-v="${x.d}">Consultar</button> <button class="btn sm" data-e="${x.d}">Editar</button> <button class="btn sm d" data-r="${x.d}">Eliminar</button></td></tr>`).join("")||emp(5,A.length?"No se encontraron aprendices con esos criterios.":"Aún no hay aprendices registrados. Use «Registrar nuevo aprendiz» para comenzar.");
}

$("#qA").oninput=$("#fJa").oninput=rA;

function abrir(d,pre){
    ed=d;
    const x=d&&ap(d)||{n:"",a:"",d:pre||"",j:"Mañana",p:""};
    $("#mT").textContent=d?"Editar aprendiz":"Registrar nuevo aprendiz";
    $("#fn").value=x.n;
    $("#fa").value=x.a;
    $("#fd").value=x.d;
    $("#fd").readOnly=!!d;
    $("#fj").value=x.j;
    $("#fp").value=x.p;
    ["fn","fa","fd","fp"].forEach(i=>setE(i,""));
    $("#dup").innerHTML="";
    $("#mForm").classList.add("on");
}

$("#bNuevo").onclick=()=>abrir();

$("#bGuardar").onclick=async()=>{
    const o={
        n:$("#fn").value.trim(),
        a:$("#fa").value.trim(),
        d:$("#fd").value.trim(),
        j:$("#fj").value,
        p:$("#fp").value.trim()
    };

    let ok=1;
    ok&=setE("fn",o.n?"":"Escriba el nombre.");
    ok&=setE("fa",o.a?"":"Escriba el apellido.");
    ok&=setE("fd",!o.d?"Escriba el número de documento.":!/^\d{5,15}$/.test(o.d)?"Use solo números (entre 5 y 15 dígitos).":"");
    ok&=setE("fp",o.p?"":"Escriba el programa de formación.");
    $("#dup").innerHTML="";
    if(!ok)return;

    if(!ed&&ap(o.d)){
        $("#dup").innerHTML=bn("w",'Este aprendiz ya se encuentra registrado.<br><button class="btn sm" id="bEx" style="margin-top:8px">Consultar aprendiz existente</button>');
        $("#bEx").onclick=()=>{
            $("#mForm").classList.remove("on");
            $("#qA").value=o.d;
            $("#fJa").value="";
            rA();
            toast("Mostrando el aprendiz ya registrado.");
        };
        return;
    }

    const boton=$("#bGuardar");
    boton.disabled=true;

    try{
        const cuerpo={
            nombre:o.n,
            apellido:o.a,
            documento:o.d,
            jornada:o.j,
            programa_formacion:o.p
        };

        if(ed){
            const existente=ap(ed);
            await api("/aprendices/"+existente.id,{
                method:"PUT",
                body:JSON.stringify(cuerpo)
            });
        }else{
            await api("/aprendices",{
                method:"POST",
                body:JSON.stringify(cuerpo)
            });
        }

        $("#mForm").classList.remove("on");
        await cargarAprendices();
        await all();
        toast(ed?"Datos actualizados correctamente.":"Aprendiz registrado correctamente.");
        ed=null;

    }catch(error){
        toast(error.message);
    }finally{
        boton.disabled=false;
    }
};

$("#tA").onclick=x=>{
    const b=x.target.closest("button");
    if(!b)return;
    const D=b.dataset;

    if(D.e)abrir(D.e);

    if(D.v){
        $("#doc").value=D.v;
        go("acceso");
        buscar();
    }

    if(D.r){
        const a=ap(D.r);
        if(dentro(D.r))return toast("No se puede eliminar: el aprendiz está dentro del centro. Registre primero su salida.");
        del=D.r;
        $("#delTx").textContent="Se eliminará a "+a.n+" "+a.a+" ("+del+"). Su historial de movimientos se conservará.";
        $("#mDel").classList.add("on");
    }
};

$("#bDel").onclick=async()=>{
    const aprendiz=ap(del);
    if(!aprendiz)return;

    try{
        await api("/aprendices/"+aprendiz.id,{
            method:"DELETE"
        });

        $("#mDel").classList.remove("on");
        await cargarAprendices();
        await all();
        toast("Aprendiz eliminado correctamente.");
        del=null;

    }catch(error){
        toast(error.message);
    }
};
$$("[data-x]").forEach(b=>b.onclick=()=>b.closest(".mod").classList.remove("on"));
// Historial general

async function rH(){
    const f=$("#hF").value;
    const d=$("#hD").value.trim();
    const n=$("#hN").value.trim();
    const j=$("#hJ").value;
    const t=$("#hT").value;

    try{
        const parametros=new URLSearchParams();

        if(f)parametros.set("fecha_inicio",f);
        if(f)parametros.set("fecha_fin",f);
        if(d)parametros.set("documento",d);
        if(n)parametros.set("nombre",n);
        if(j)parametros.set("jornada",j);

        if(t){
            parametros.set("tipo",t==="I"?"ingreso":"salida");
        }

        parametros.set("pagina","1");
        parametros.set("limite","100");

        const datos=await api("/movimientos/historial?"+parametros.toString());

        const movimientos=(datos.movimientos||[]).map(m=>({
            d:m.aprendiz_documento,
            nm:m.aprendiz_nombre+" "+m.aprendiz_apellido,
            j:m.aprendiz_jornada,
            t:m.tipo==="ingreso"?"I":"S",
            ts:m.registrado_en,
            g:m.guardia_nombre
        }));

        $("#tH").innerHTML=movimientos.length
            ?rowsM(movimientos,1)
            :emp(7,"No hay movimientos con esos filtros.");

    }catch(error){
        toast(error.message);
    }
}

$$(".hf").forEach(x=>x.oninput=rH);
// Inicio
authUI("l");

async function restaurarSesion() {
    if (!token) {
        ses = null;
        $("#auth").hidden = false;
        return;
    }

    try {
        const respuesta = await api("/auth/sesion");
        const g = respuesta.guardia;

        ses = {
            id: g.id,
            e: g.email,
            n: g.nombre_completo,
            rol: g.rol
        };

        sv("sena-s", ses, 1);
        entrar();

    } catch (error) {
        token = null;
        sessionStorage.removeItem("sena-token");
        ses = null;
        sv("sena-s", null, 1);
        $("#auth").hidden = false;
    }
}


function renderGuardias(lista){
    const tabla = $("#tG");

    if(!lista || lista.length === 0){
        tabla.innerHTML = emp(5,"No se encontraron guardias.");
        return;
    }

    tabla.innerHTML = lista.map(g => `
        <tr>
            <td>${e(g.nombre_completo || "")}</td>
            <td>${e(g.email || "")}</td>
            <td>${g.rol === "administrador" ? "Administrador" : "Guardia"}</td>
            <td>${g.activo ? "Activo" : "Inactivo"}</td>
            <td>
                ${g.rol === "administrador" ? "—" : `
                    <button class="btn ${g.activo ? "d" : "p"}"
                        data-estado-id="${e(g.id)}"
                        data-activo="${g.activo ? "true" : "false"}">
                        ${g.activo ? "Desactivar" : "Activar"}
                    </button>
                `}
            </td>
        </tr>
    `).join("");
}

async function cargarGuardias(){
    try{
        const respuesta = await api("/guardias");
        renderGuardias(respuesta.guardias);
    }catch(error){
        toast(error.message);
    }
}

async function buscarGuardia(){
    const correo = $("#qG").value.trim();

    if(!correo){
        toast("Escriba un correo electrónico para buscar.");
        return;
    }

    try{
        const respuesta = await api("/guardias/buscar/" + encodeURIComponent(correo));
        renderGuardias([respuesta.guardia]);
    }catch(error){
        $("#tG").innerHTML = emp(5,"No se encontró una cuenta con ese correo.");
        toast(error.message);
    }
}

$("#bBuscarG").onclick = buscarGuardia;
$("#bTodosG").onclick = cargarGuardias;

$("#qG").onkeydown = function(event){
    if(event.key === "Enter") buscarGuardia();
};

$("#tG").onclick = async function(event){
    const boton = event.target.closest("[data-estado-id]");
    if(!boton) return;

    const id = boton.dataset.estadoId;
    const activo = boton.dataset.activo === "true";

    try{
        await api("/guardias/" + encodeURIComponent(id) + "/estado",{
            method:"PATCH",
            body:JSON.stringify({activo:!activo})
        });

        toast(activo ? "Guardia desactivado correctamente." : "Guardia activado correctamente.");
        cargarGuardias();
    }catch(error){
        toast(error.message);
    }
};

restaurarSesion();

;
