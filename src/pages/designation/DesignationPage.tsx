import { MasterListPage } from '../../features/department/components/MasterList/MasterListPage';
import { designationMasterConfig } from '../../features/designation/config/designationMasterConfig';

const DesignationPage = () => <MasterListPage config={designationMasterConfig} />;

export default DesignationPage;
