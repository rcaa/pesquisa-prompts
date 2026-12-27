import { isMobile } from "../../support/utils";
import { User } from "../../../src/models";

describe("User Sign-up and Login", function () {
  beforeEach(function () {
    cy.task("db:seed");
  });

  it("should redirect unauthenticated user to signin page", function () {
    cy.visit("/");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should redirect to the home page after login", function () {
    cy.database("find", "users").then((user: User) => {
      cy.login(user.username, "s3cret");
    });
    cy.location("pathname").should("equal", "/");
  });

  it("should remember a user session", function () {
    cy.database("find", "users").then((user: User) => {
      cy.login(user.username, "s3cret", { rememberUser: true });
    });

    cy.getCookie("connect.sid").should("have.property", "expiry");
  });

  it("should allow a visitor to sign-up, login, and logout", function () {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").type("Ned");
    cy.getBySel("signup-last-name").type("Stark");
    cy.getBySel("signup-username").type("nedstark");
    cy.getBySel("signup-password").type("winteriscoming");
    cy.getBySel("signup-confirmPassword").type("winteriscoming");
    cy.getBySel("signup-submit").click();

    cy.location("pathname").should("equal", "/signin");

    cy.login("nedstark", "winteriscoming");

    cy.getBySel("user-onboarding-dialog").should("be.visible");

    cy.getBySel("user-onboarding-next").click();

    cy.getBySel("bankaccount-bankName-input").type("The Iron Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    cy.getBySel("user-onboarding-next").click();

    cy.getBySel("user-onboarding-dialog").should("not.be.visible");

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-signout").click();

    cy.location("pathname").should("equal", "/signin");
  });
});
