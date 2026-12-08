import { api } from "@/axios/axiosInstance";

export const createVariation = async (variationData) => {
  const res = await api.post("/variations/createVariation", variationData);
  return res.data;
};

export const updateVariation = async ({ id, variationData }) => {
  const res = await api.patch("/variations/updateVariation", variationData, {
    params: { id },
  });
  return res.data;
};

export const getAllVariationsAsType = async (type) => {
  const res = await api.get(
    `/variations/getAllVariationsAsType/${encodeURIComponent(type)}`,
  );
  return res.data;
};

export const getAllVariations = async () => {
  const res = await api.get("/variations/getAllVariations");
  return res.data;
};

export const deleteVariation = async (id) => {
  const res = await api.delete("/variations/deleteVariation", {
    params: { id },
  });
  return res.data;
};
