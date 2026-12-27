import { bluemegConfig } from '@/configs/bluemegConfig';
import { BluemegAuthService } from '@incorp-inc/commons-package';

export interface SearchCompanyByNamePayload {
    countries: string[];
    limit: number;
    page: string;
    searchString: string;
    sortBy: string;
}

const authService = new BluemegAuthService(bluemegConfig);

async function bluemegFetch(path: string, init: RequestInit = {}): Promise<any> {
    const authData = await authService.getAuthToken();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
        const response = await fetch(`${process.env.BLUEMEG_BASE_URL}${path}`, {
            ...init,
            headers: {
                'Content-Type': 'application/json',
                'accept': 'application/json',
                'origin': process.env.BLUEMEG_ORIGIN || '',
                'Authorization': authData.authToken,
                'userid': authData._id,
                ...(init.headers ?? {}),
            },
            signal: controller.signal,
        });

        if (!response.ok) {
            throw new Error(`${path} failed: ${response.status} ${response.statusText}`);
        }

        return await response.json();
    } finally {
        clearTimeout(timeoutId);
    }
}

export async function searchCompanyByName(filterData: SearchCompanyByNamePayload): Promise<any> {
    return bluemegFetch('/companies/search', { method: 'POST', body: JSON.stringify(filterData) });
}

// Search results omit `settings`; the detail endpoint returns it.
export async function getCompanyById(companyId: string): Promise<any> {
    return bluemegFetch(`/companies/${encodeURIComponent(companyId)}`);
}
