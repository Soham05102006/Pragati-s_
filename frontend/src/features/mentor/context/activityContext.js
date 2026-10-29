import { createContext, useContext } from "react";

export const ActivityContext = createContext();

export const useActivityContext = () => useContext(ActivityContext);
