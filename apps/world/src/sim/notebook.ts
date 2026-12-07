import { create } from "zustand";
import { persist } from "zustand/middleware";

interface Notebook {
  claims: string[];
  argument: string;
  answers: Record<string,string>;
  observe: (id:string) => void;
  write: (argument:string) => void;
  answer: (question:string, response:string) => void;
}

export const useNotebook = create<Notebook>()(persist(set => ({
  claims: [], argument: "", answers: {},
  observe: id => set(s => s.claims.includes(id) ? s : {claims:[...s.claims,id]}),
  write: argument => set({argument}),
  answer: (question,response) => set(s => ({answers:{...s.answers,[question]:response}})),
}), {name:"walk-nalanda-field-notebook-v1"}));
