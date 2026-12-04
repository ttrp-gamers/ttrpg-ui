import "./Admin.css";
// import {UserQueryBuilder} from "./components/AdminUserQueryBuilder"
import {AdminTable} from "./components/AdminTable";
// import {AdminUserQuery, UserDTO, UserRole, QueryValue} from "./admin_types"
import {Navigate} from "react-router-dom";
import {useAuth} from "../auth/AuthContext";

export default function Admin(){
    const {user} = useAuth();

    if (user?.role !== "ADMIN"){
        return <Navigate to="/overview" replace />;
    }

    return (
    <div className="admin_panel">
        <AdminTable />
    </div>
    );
}
