export type StudyImage = {
  id: string;
  group: "Site" | "Sculpture" | "Manuscripts" | "Robes" | "Materials";
  title: string;
  author: string;
  page: string;
  image: string;
  license: string;
  rights: string;
  original?: string;
  digest?: string;
  scan?: string;
};
