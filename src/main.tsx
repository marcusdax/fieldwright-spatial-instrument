import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { FieldApp } from "@/components/field/FieldApp";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FieldApp />
  </StrictMode>,
);
