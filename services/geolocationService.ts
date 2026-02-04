
export const getAddressFromCoordinates = async (lat: number, lon: number): Promise<string> => {
    try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
        if (!response.ok) {
            throw new Error('Falha ao buscar o endereço.');
        }
        const data = await response.json();
        if (data && data.display_name) {
            return data.display_name;
        }
        return "Endereço não encontrado.";
    } catch (error) {
        console.error("Erro ao buscar endereço:", error);
        return "Não foi possível obter o endereço.";
    }
};
