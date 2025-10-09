import axios, { AxiosInstance } from 'axios';
import { RegisterInfo, RegisterResult } from './dto';

export const DAEMON_DEFAULT_PORT = 19627;
export const DAEMON_DEFAULT_PREFIX = "/opentool-daemon";

export class DaemonClient {
    private axiosInstance: AxiosInstance;

    constructor(port?: number) {
        const newPort = (port != null && port > 0) ? port : DAEMON_DEFAULT_PORT;
        const baseURL = `http://localhost:${newPort}${DAEMON_DEFAULT_PREFIX}`;
        this.axiosInstance = axios.create({ 
            baseURL,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            }
        });
    }

    async register(registerInfo: RegisterInfo): Promise<RegisterResult> {
        try {
            const response = await this.axiosInstance.post('/register', registerInfo.toJson());
            return RegisterResult.fromJson(response.data);
        } catch (error) {
            if (error instanceof Error) {
                return new RegisterResult("-1", error.message);
            }
            return new RegisterResult("-1", "An unknown error occurred");
        }
    }
}