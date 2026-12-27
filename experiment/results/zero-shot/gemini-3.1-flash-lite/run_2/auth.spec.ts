import { User } from "../../../src/models/user";

describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  describe("Sign Up", () => {
    it("should allow a new user to sign up", () => {
      cy.visit("/signup");

      cy.getBySel("signup-first-name").type("Jane");
      cy.getBySel("signup-last-name").type("Doe");
      cy.getBySel("signup-username").type("janedoe");
      cy.getBySel("signup-password").type("s3cret");
      cy.getBySel("signup-confirmPassword").type("s3cret");
      cy.getBySel("signup-submit").click();

      cy.location("pathname").should("equal", "/signin");
    });

    it("should show validation errors for invalid sign up input", () => {
      cy.visit("/signup");

      cy.getBySel("signup-submit").should("be.disabled");
      cy.getBySel("signup-username").type("user");
      cy.getBySel("signup-password").type("123");
      cy.getBySel("signup-confirmPassword").type("456");
      
      cy.contains("Password must contain at least 4 characters").should("be.visible");
      cy.contains("Password does not match").should("be.visible");
    });
  });

  describe("Sign In", () => {
    it("should allow an existing user to sign in", () => {
      cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: User) => {
        cy.visit("/signin");
        cy.getBySel("signin-username").type(user.username);
        cy.getBySel("signin-password").type("s3cret");
        cy.getBySel("signin-submit").click();

        cy.location("pathname").should("equal", "/");
        cy.getBySel("sidenav-username").should("contain", user.firstName);
      });
    });

    it("should show error for incorrect credentials", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").type("wronguser");
      cy.getBySel("signin-password").type("wrongpassword");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error").should("be.visible").and("contain", "Incorrect username or password");
    });
  });

  describe("Session and Logout", () => {
    it("should persist session and allow logout", () => {
      cy.loginByXstate("Katharina_Bernier");
      cy.visit("/");
      cy.location("pathname").should("equal", "/");

      cy.logoutByXstate();
      cy.location("pathname").should("equal", "/signin");
    });

    it("should redirect unauthenticated users to signin", () => {
      cy.visit("/personal");
      cy.location("pathname").should("equal", "/signin");
    });
  });

  describe("Onboarding", () => {
    it("should show onboarding for new users without bank accounts", () => {
      // Create a user without bank accounts via API
      cy.request("POST", `${Cypress.env("apiUrl")}/users`, {
        firstName: "New",
        lastName: "User",
        username: "newuser",
        password: "password",
      }).then((res) => {
        cy.loginByXstate("newuser", "password");
        cy.visit("/");
        
        cy.getBySel("user-onboarding-dialog").should("be.visible");
        cy.getBySel("user-onboarding-dialog-title").should("contain", "Get Started");
        
        cy.getBySel("user-onboarding-next").click();
        cy.getBySel("bankaccount-bankName-input").type("Test Bank");
        cy.getBySel("bankaccount-accountNumber-input").type("123456789");
        cy.getBySel("bankaccount-routingNumber-input").type("987654321");
        cy.getBySel("bankaccount-submit").click();
        
        cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
        cy.getBySel("user-onboarding-next").click();
        cy.getBySel("user-onboarding-dialog").should("not.exist");
      });
    });
  });
});
