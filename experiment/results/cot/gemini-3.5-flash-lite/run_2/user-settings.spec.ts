describe("User Settings", () => {
  beforeEach(() => {
    cy.database("seed", "users");
    cy.loginByXstate("tote_gislason");
    cy.visit("/settings");
  });

  it("renders user settings form with current user profile data", () => {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", "Tote");
    cy.getBySel("user-settings-lastName-input").should("have.value", "Gislason");
    cy.getBySel("user-settings-email-input").should("not.have.value", "");
    cy.getBySel("user-settings-phoneNumber-input").should("not.have.value", "");
    cy.getBySel("user-settings-submit").should("be.enabled");
  });

  it("displays validation errors when required fields are cleared", () => {
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.getBySel("user-settings-firstName-input").should("have.attr", "aria-invalid", "true");
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.getBySel("user-settings-lastName-input").should("have.attr", "aria-invalid", "true");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates user profile settings successfully", () => {
    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");

    cy.getBySel("user-settings-firstName-input").clear().type("UpdatedFirstName");
    cy.getBySel("user-settings-lastName-input").clear().type("UpdatedLastName");
    cy.getBySel("user-settings-email-input").clear().type("updated.email@example.com");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("5551234567");

    cy.getBySel("user-settings-submit").click();

    cy.wait("@updateUser").then((xhr: any) => {
      expect(xhr.status).to.equal(204);
    });

    cy.reload();
    cy.getBySel("user-settings-firstName-input").should("have.value", "UpdatedFirstName");
    cy.getBySel("user-settings-lastName-input").should("have.value", "UpdatedLastName");
    cy.getBySel("user-settings-email-input").should("have.value", "updated.email@example.com");
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", "5551234567");
  });
});
