import { ayuda, Campo, entradaCls, type PasoProps } from "./comun";

interface Props extends PasoProps {
  nombre: string;
  email: string;
  password: string;
  onNombre: (v: string) => void;
  onEmail: (v: string) => void;
  onPassword: (v: string) => void;
}

export default function PasoDatos({ nombre, email, password, onNombre, onEmail, onPassword, errores, limpiar }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <Campo id="nombre" label="Nombre y apellidos" error={errores.nombre}>
        <input id="nombre" autoComplete="off" value={nombre} onChange={(e) => { onNombre(e.target.value); limpiar("nombre"); }} className={entradaCls} {...ayuda("nombre", errores)} />
      </Campo>
      <Campo id="email" label="Email" error={errores.email}>
        <input id="email" type="email" autoComplete="off" value={email} onChange={(e) => { onEmail(e.target.value); limpiar("email"); }} className={entradaCls} {...ayuda("email", errores)} />
      </Campo>
      <Campo id="password" label="Contraseña (inventada)" error={errores.password}>
        <input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => { onPassword(e.target.value); limpiar("password"); }} className={entradaCls} {...ayuda("password", errores)} />
      </Campo>
    </div>
  );
}
