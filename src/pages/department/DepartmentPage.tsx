import { MasterListPage } from '../../features/department/components/MasterList/MasterListPage';
import { departmentMasterConfig } from '../../features/department/config/departmentMasterConfig';

const DepartmentPage = () => <MasterListPage config={departmentMasterConfig} />;

export default DepartmentPage;
