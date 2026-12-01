import axios from "axios";
const communityApi = axios.create({
    baseURL: `${
        import.meta.env.VITE_API_URL ||
        "http://localhost:5000/api"
    }/communities`,
    timeout: 10000,
});
communityApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const getAllCommunities = async (signal) => {
    const response = await communityApi.get("/", { signal });
    return response.data;
};

export const getCommunityByName = async (name, signal) => {
    const response = await communityApi.get(
        `/${encodeURIComponent(name)}`,
        { signal }
    );

    return response.data;
};

export const createCommunity = async (data, token) => {
    const response = await communityApi.post("/", data, {
        headers: token
            ? { Authorization: `Bearer ${token}` }
            : {},
    });

    return response.data;
};

export const joinCommunity = async (name, token) => {
    const response = await communityApi.post(
        `/${encodeURIComponent(name)}/join`,
        {},
        {
            headers: token
                ? { Authorization: `Bearer ${token}` }
                : {},
        }
    );

    return response.data;
};

export const leaveCommunity = async (name, token) => {
    const response = await communityApi.post(
        `/${encodeURIComponent(name)}/leave`,
        {},
        {
            headers: token
                ? { Authorization: `Bearer ${token}` }
                : {},
        }
    );

    return response.data;
};