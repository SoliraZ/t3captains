import { useLocalStorage } from "../../hooks/useLocalStorage";
import { Studio, initial } from "./studioLogic";
export const useStudio = () =>
  useLocalStorage("t3code:captains:studio:v1", initial, Studio);
