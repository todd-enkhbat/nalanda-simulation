import { create } from "zustand";
import { persist } from "zustand/middleware";

interface Notebook {
  /** Claims whose evidence you opened. */
  claims: string[];
  /** Glossary terms you looked up. */
  terms: string[];
  argument: string;
  answers: Record<string,string>;
  observe: (id:string) => void;
  lookUp: (id:string) => void;
  write: (argument:string) => void;
  answer: (question:string, response:string) => void;
}

export const useNotebook = create<Notebook>()(persist(set => ({
  claims: [], terms: [], argument: "", answers: {},
  observe: id => set(s => s.claims.includes(id) ? s : {claims:[...s.claims,id]}),
  lookUp: id => set(s => s.terms.includes(id) ? s : {terms:[...s.terms,id]}),
  write: argument => set({argument}),
  answer: (question,response) => set(s => ({answers:{...s.answers,[question]:response}})),
}), {name:"walk-nalanda-field-notebook-v1"}));
